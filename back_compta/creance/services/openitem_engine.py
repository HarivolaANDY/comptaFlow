from decimal import Decimal
from typing import List
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.db.models import Sum

from creance.models import (
    PosteOuvert, AffectationPaiement, Paiement, Litige,
    EvaluationProvision, EcritureProvision, PassationPerte,
    Relance, HistoriquePosteOuvert, HistoriqueSoldePartenaire,
    DocumentFinancier
)
from .commands import (
    CreateOpenItemCommand, CancelOpenItemCommand, ReopenOpenItemCommand,
    AllocatePaymentCommand, RemoveAllocationCommand, ReversePaymentCommand,
    UpdateRemainingAmountCommand, UpdateStatusCommand, CreateDisputeCommand,
    ResolveDisputeCommand, EvaluateProvisionCommand, CreateProvisionEntryCommand,
    WriteOffCommand, ComputeAgingCommand, GenerateRemindersCommand,
    CreateSnapshotCommand, CreatePartnerSnapshotCommand
)
from .exceptions import NegativeRemainingAmount
from .events import EventBus, OpenItemCreatedEvent, RemainingAmountUpdatedEvent


class OpenItemEngine:
    """
    Façade principale du OpenItem Engine.
    Toutes les opérations passent par ici et sont exécutées de manière atomique.
    """

    @transaction.atomic
    def create_open_item(self, command: CreateOpenItemCommand) -> PosteOuvert:
        """
        Crée un nouveau poste ouvert à partir d'un document financier validé.
        Cette opération est idempotente.
        """
        # Idempotence: si un poste ouvert existe déjà pour ce document source, le retourner
        existing = PosteOuvert.objects.filter(document_source_id=command.document_id).first()
        if existing:
            return existing

        # Récupération du document financier
        document = get_object_or_404(DocumentFinancier, id=command.document_id)

        # Validation métier
        from .validation_service import ValidationService
        ValidationService.validate_document_for_open_item(document)

        # Détermination du type de PosteOuvert
        type_mapping = {
            'FACTURE': 'CREANCE',
            'FACTURE_FOURNISSEUR': 'DETTE',
            'AVOIR': 'AVOIR',
            'ACOMPTE': 'ACOMPTE',
            'AJUSTEMENT': 'AJUSTEMENT',
        }
        poste_type = type_mapping.get(document.type_document, 'CREANCE')

        # Création de l'OpenItem
        poste = PosteOuvert.objects.create(
            partenaire=document.partenaire,
            document_source=document,
            type=poste_type,
            montant_original=document.montant_total,
            montant_restant=document.montant_total,
            date_emission=document.date_emission,
            date_echeance=document.date_echeance,
            statut='OUVERT'
        )

        # Publication de l'événement de domaine
        EventBus.publish(OpenItemCreatedEvent(
            open_item_id=poste.id,
            document_id=document.id,
            partenaire_id=document.partenaire.id,
            montant=document.montant_total
        ))

        return poste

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
        raise NotImplementedError()

    @transaction.atomic
    def reopen_open_item(self, command: ReopenOpenItemCommand) -> PosteOuvert:
        raise NotImplementedError()

    @transaction.atomic
    def allocate_payment(self, command: AllocatePaymentCommand) -> AffectationPaiement:
        raise NotImplementedError()

    @transaction.atomic
    def remove_allocation(self, command: RemoveAllocationCommand) -> AffectationPaiement:
        raise NotImplementedError()

    @transaction.atomic
    def reverse_payment(self, command: ReversePaymentCommand) -> Paiement:
        raise NotImplementedError()

    @transaction.atomic
    def create_dispute(self, command: CreateDisputeCommand) -> Litige:
        raise NotImplementedError()

    @transaction.atomic
    def resolve_dispute(self, command: ResolveDisputeCommand) -> Litige:
        raise NotImplementedError()

    @transaction.atomic
    def evaluate_provision(self, command: EvaluateProvisionCommand) -> EvaluationProvision:
        raise NotImplementedError()

    @transaction.atomic
    def create_provision_entry(self, command: CreateProvisionEntryCommand) -> EcritureProvision:
        raise NotImplementedError()

    @transaction.atomic
    def write_off(self, command: WriteOffCommand) -> PassationPerte:
        raise NotImplementedError()

    def compute_aging(self, command: ComputeAgingCommand) -> dict:
        raise NotImplementedError()

    @transaction.atomic
    def generate_reminders(self, command: GenerateRemindersCommand) -> List[Relance]:
        raise NotImplementedError()

    @transaction.atomic
    def create_snapshot(self, command: CreateSnapshotCommand) -> HistoriquePosteOuvert:
        raise NotImplementedError()

    @transaction.atomic
    def create_partner_snapshot(self, command: CreatePartnerSnapshotCommand) -> HistoriqueSoldePartenaire:
        raise NotImplementedError()
