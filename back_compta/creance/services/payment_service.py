from creance.models import Paiement
from .exceptions import AlreadyReversed
from .events import EventBus, PaymentReversedEvent

class PaymentService:
    """Service de traitement des paiements entrants et sortants."""

    @staticmethod
    def reverse_payment(payment: Paiement, reason: str) -> Paiement:
        """
        Annule complètement un paiement.
        Toutes les allocations associées sont supprimées et les montants restants
        des postes ouverts concernés sont recalculés.
        """
        if payment.statut == 'ANNULE':
            raise AlreadyReversed(
                f"Le paiement {payment.reference} est déjà annulé."
            )

        # Récupérer et supprimer toutes les affectations liées
        affectations = list(payment.affectations.all())
        
        from .allocation_service import AllocationService
        for affectation in affectations:
            AllocationService.remove_allocation(affectation)

        # Mettre à jour le statut du paiement
        payment.statut = 'ANNULE'
        payment.save(update_fields=['statut', 'updated_at'])

        # Publier l'événement
        EventBus.publish(PaymentReversedEvent(
            payment_id=payment.id,
            reason=reason
        ))

        return payment
