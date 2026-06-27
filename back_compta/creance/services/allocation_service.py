from creance.models import AffectationPaiement, Paiement, PosteOuvert
from .validation_service import ValidationService
from .events import EventBus, PaymentAllocatedEvent, AllocationRemovedEvent

class AllocationService:
    """Service de gestion des allocations (rapprochements) de paiement."""

    @staticmethod
    def allocate(payment: Paiement, open_item: PosteOuvert, amount, user=None, notes=None) -> AffectationPaiement:
        """
        Crée une affectation de paiement pour un PosteOuvert.
        """
        # Valider l'allocation
        ValidationService.validate_payment_for_allocation(payment, open_item, amount)

        # Créer l'affectation
        allocation = AffectationPaiement.objects.create(
            paiement=payment,
            poste_ouvert=open_item,
            montant_affecte=amount
        )

        # Mettre à jour le montant restant (via l'engine pour centraliser la logique et l'événement)
        from .openitem_engine import OpenItemEngine
        from .commands import UpdateRemainingAmountCommand
        engine = OpenItemEngine()
        engine.update_remaining_amount(UpdateRemainingAmountCommand(open_item_id=open_item.id))

        # Publier l'événement
        EventBus.publish(PaymentAllocatedEvent(
            allocation_id=allocation.id,
            payment_id=payment.id,
            open_item_id=open_item.id,
            montant=amount
        ))

        return allocation

    @staticmethod
    def remove_allocation(allocation: AffectationPaiement) -> AffectationPaiement:
        """
        Annule une affectation de paiement.
        """
        open_item = allocation.poste_ouvert
        payment = allocation.paiement
        amount = allocation.montant_affecte
        allocation_id = allocation.id

        # Supprimer l'affectation de la base
        allocation.delete()

        # Mettre à jour le montant restant
        from .openitem_engine import OpenItemEngine
        from .commands import UpdateRemainingAmountCommand
        engine = OpenItemEngine()
        engine.update_remaining_amount(UpdateRemainingAmountCommand(open_item_id=open_item.id))

        # Publier l'événement
        EventBus.publish(AllocationRemovedEvent(
            allocation_id=allocation_id,
            payment_id=payment.id,
            open_item_id=open_item.id,
            montant=amount
        ))

        return allocation
