from decimal import Decimal
from typing import List
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.db.models import Sum

from creance.models import (
    PosteOuvert, AffectationPaiement, Paiement, Litige,
    EvaluationProvision, EcritureProvision, PassationPerte,
    Relance, HistoriquePosteOuvert, HistoriqueSoldePartenaire,
    DocumentFinancier, Partenaire, Facture, LigneFacture,
)
from .commands import (
    CreateOpenItemCommand, CancelOpenItemCommand, ReopenOpenItemCommand,
    AllocatePaymentCommand, RemoveAllocationCommand, ReversePaymentCommand,
    UpdateRemainingAmountCommand, UpdateStatusCommand, CreateDisputeCommand,
    ResolveDisputeCommand, EvaluateProvisionCommand, CreateProvisionEntryCommand,
    WriteOffCommand, ComputeAgingCommand, GenerateRemindersCommand,
    CreateSnapshotCommand, CreatePartnerSnapshotCommand,
    CreateInvoiceWithOpenItemCommand,
)
from .exceptions import (
    NegativeRemainingAmount, AlreadyCancelled, HasAllocations, NotCancelled
)
from .events import (
    EventBus, RemainingAmountUpdatedEvent,
    OpenItemCancelledEvent, OpenItemReopenedEvent,
)


class OpenItemEngine:
    """
    Façade principale du OpenItem Engine.
    Toutes les opérations passent par ici et sont exécutées de manière atomique.
    """

    @transaction.atomic
    def create_open_item(self, command: CreateOpenItemCommand) -> PosteOuvert:
        """
        Crée un nouveau poste ouvert à partir d'un document financier validé.
        Cette opération est idempotente et déléguée à InvoiceService.
        """
        existing = PosteOuvert.objects.filter(document_source_id=command.document_id).first()
        if existing:
            return existing

        document = get_object_or_404(DocumentFinancier, id=command.document_id)
        from .invoice_service import InvoiceService
        return InvoiceService.create_open_item_from_document(document)

    @transaction.atomic
    def create_invoice_with_open_item(self, command: CreateInvoiceWithOpenItemCommand):
        """
        Crée une facture (Facture + LigneFacture) et son PosteOuvert associé
        en une seule transaction atomique.
        """
        partenaire = get_object_or_404(Partenaire, id=command.partenaire_id)

        facture = Facture.objects.create(
            partenaire=partenaire,
            type_document='FACTURE',
            reference=command.reference,
            date_emission=command.date_emission,
            date_echeance=command.date_echeance,
            montant_total=command.montant_total,
            statut='VALIDE',
            montant_ht=command.montant_ht,
            montant_taxe=command.montant_taxe,
            devise=command.devise,
            notes=command.notes or '',
        )

        for i, ligne in enumerate(command.lignes, start=1):
            total_ligne = ligne.quantite * ligne.prix_unitaire * (Decimal('1') + ligne.taux_taxe / Decimal('100'))
            LigneFacture.objects.create(
                facture=facture,
                numero_ligne=i,
                description=ligne.description,
                quantite=ligne.quantite,
                prix_unitaire=ligne.prix_unitaire,
                taux_taxe=ligne.taux_taxe,
                total_ligne=total_ligne,
            )

        from .invoice_service import InvoiceService
        poste = InvoiceService.create_open_item_from_document(facture)

        return facture, poste

    @transaction.atomic
    def allocate_payment(self, command: AllocatePaymentCommand) -> AffectationPaiement:
        """
        Crée une affectation de paiement pour un PosteOuvert.
        Délégué à AllocationService.
        """
        payment = get_object_or_404(Paiement, id=command.payment_id)
        open_item = get_object_or_404(PosteOuvert, id=command.open_item_id)
        from .allocation_service import AllocationService
        return AllocationService.allocate(
            payment=payment,
            open_item=open_item,
            amount=command.amount,
            user=command.user_id,
            notes=command.notes
        )

    @transaction.atomic
    def remove_allocation(self, command: RemoveAllocationCommand) -> AffectationPaiement:
        """
        Supprime une affectation de paiement.
        Délégué à AllocationService.
        """
        allocation = get_object_or_404(AffectationPaiement, id=command.allocation_id)
        from .allocation_service import AllocationService
        return AllocationService.remove_allocation(allocation)

    @transaction.atomic
    def reverse_payment(self, command: ReversePaymentCommand) -> Paiement:
        """
        Annule un paiement et supprime toutes ses affectations.
        Délégué à PaymentService.
        """
        payment = get_object_or_404(Paiement, id=command.payment_id)
        from .payment_service import PaymentService
        return PaymentService.reverse_payment(payment, command.reason)

    @transaction.atomic
    def update_remaining_amount(self, command: UpdateRemainingAmountCommand) -> Decimal:
        """
        Recalcule le montant restant en fonction des allocations de paiement actives.
        Si le montant restant change, met à jour le statut du poste ouvert.
        """
        open_item = get_object_or_404(PosteOuvert, id=command.open_item_id)

        # Somme des allocations de paiement
        total_allocated = open_item.affectations.aggregate(
            total=Sum('montant_affecte')
        )['total'] or Decimal('0.00')

        new_remaining = open_item.montant_original - total_allocated

        if new_remaining < 0:
            raise NegativeRemainingAmount(
                f"Le montant restant calculé pour le poste {open_item.id} est négatif ({new_remaining})."
            )

        old_remaining = open_item.montant_restant

        if old_remaining != new_remaining:
            open_item.montant_restant = new_remaining
            open_item.save(update_fields=['montant_restant', 'updated_at'])

            # Publier l'événement
            EventBus.publish(RemainingAmountUpdatedEvent(
                open_item_id=open_item.id,
                old_remaining=old_remaining,
                new_remaining=new_remaining
            ))

            # Mise à jour automatique du statut
            from .status_service import StatusService
            StatusService.update_status(open_item)

        return new_remaining

    @transaction.atomic
    def update_status(self, command: UpdateStatusCommand) -> str:
        """
        Détermine et applique le nouveau statut d'un PosteOuvert.
        """
        open_item = get_object_or_404(PosteOuvert, id=command.open_item_id)
        from .status_service import StatusService
        return StatusService.update_status(open_item)

    @transaction.atomic
    def cancel_open_item(self, command: CancelOpenItemCommand) -> PosteOuvert:
        open_item = get_object_or_404(PosteOuvert, id=command.open_item_id)

        if open_item.statut == 'ANNULE':
            raise AlreadyCancelled(
                f"Le poste ouvert {open_item.id} est déjà annulé."
            )
        if open_item.affectations.exists():
            raise HasAllocations(
                f"Le poste ouvert {open_item.id} a des allocations actives. "
                f"Supprimez-les avant d'annuler."
            )

        open_item.statut = 'ANNULE'
        open_item.save(update_fields=['statut', 'updated_at'])

        EventBus.publish(OpenItemCancelledEvent(
            open_item_id=open_item.id,
            reason=command.reason,
        ))

        return open_item

    @transaction.atomic
    def reopen_open_item(self, command: ReopenOpenItemCommand) -> PosteOuvert:
        open_item = get_object_or_404(PosteOuvert, id=command.open_item_id)

        if open_item.statut != 'ANNULE':
            raise NotCancelled(
                f"Le poste ouvert {open_item.id} n'est pas annulé "
                f"(statut actuel : {open_item.statut})."
            )

        open_item.statut = 'OUVERT'
        open_item.save(update_fields=['statut', 'updated_at'])

        from .status_service import StatusService
        StatusService.update_status(open_item)

        EventBus.publish(OpenItemReopenedEvent(
            open_item_id=open_item.id,
        ))

        return open_item

    @transaction.atomic
    def create_dispute(self, command: CreateDisputeCommand) -> Litige:
        open_item = get_object_or_404(PosteOuvert, id=command.open_item_id)
        from .dispute_service import DisputeService
        return DisputeService.create_dispute(open_item, command.amount, command.reason)

    @transaction.atomic
    def resolve_dispute(self, command: ResolveDisputeCommand) -> Litige:
        dispute = get_object_or_404(Litige, id=command.dispute_id)
        from .dispute_service import DisputeService
        return DisputeService.resolve_dispute(dispute, command.resolution)

    @transaction.atomic
    def evaluate_provision(self, command: EvaluateProvisionCommand) -> EvaluationProvision:
        open_item = get_object_or_404(PosteOuvert, id=command.open_item_id)
        from .provision_service import ProvisionService
        return ProvisionService.evaluate_provision(open_item, command.risk_rate, command.notes)

    @transaction.atomic
    def create_provision_entry(self, command: CreateProvisionEntryCommand) -> EcritureProvision:
        evaluation = get_object_or_404(EvaluationProvision, id=command.evaluation_id)
        from .provision_service import ProvisionService
        return ProvisionService.create_provision_entry(evaluation)

    @transaction.atomic
    def write_off(self, command: WriteOffCommand) -> PassationPerte:
        open_item = get_object_or_404(PosteOuvert, id=command.open_item_id)
        from .writeoff_service import WriteOffService
        return WriteOffService.write_off(open_item, command.reason)

    def compute_aging(self, command: ComputeAgingCommand) -> dict:
        open_item = get_object_or_404(PosteOuvert, id=command.open_item_id)
        from .aging_service import AgingService
        result = AgingService.compute_aging(open_item, command.reference_date)
        return {
            'days_overdue': result.days_overdue,
            'bucket': result.bucket,
            'is_overdue': result.is_overdue,
        }

    @transaction.atomic
    def generate_reminders(self, command: GenerateRemindersCommand) -> List[Relance]:
        from .reminder_service import ReminderService
        return ReminderService.generate_reminders(command.reference_date)

    @transaction.atomic
    def create_snapshot(self, command: CreateSnapshotCommand) -> HistoriquePosteOuvert:
        open_item = get_object_or_404(PosteOuvert, id=command.open_item_id)
        from .snapshot_service import SnapshotService
        return SnapshotService.create_snapshot(open_item, command.snapshot_date)

    @transaction.atomic
    def create_partner_snapshot(self, command: CreatePartnerSnapshotCommand) -> HistoriqueSoldePartenaire:
        partenaire = get_object_or_404(Partenaire, id=command.partenaire_id)
        from .snapshot_service import SnapshotService
        return SnapshotService.create_partner_snapshot(partenaire, command.snapshot_date)
