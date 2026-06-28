from decimal import Decimal
from creance.models import Litige, PosteOuvert
from .exceptions import AlreadyDisputed, AlreadyResolved, AmountTooLarge
from .events import EventBus, DisputeCreatedEvent, DisputeResolvedEvent
from .status_service import StatusService


class DisputeService:

    @staticmethod
    def create_dispute(open_item: PosteOuvert, amount: Decimal, reason: str) -> Litige:
        if open_item.litiges.filter(statut__in=['OUVERT', 'EN_EXAMEN']).exists():
            raise AlreadyDisputed(
                f"Le poste ouvert {open_item.id} a déjà un litige actif."
            )
        if amount > open_item.montant_restant:
            raise AmountTooLarge(
                f"Le montant contesté ({amount}) dépasse le montant restant ({open_item.montant_restant})."
            )

        dispute = Litige.objects.create(
            poste_ouvert=open_item,
            montant_conteste=amount,
            motif=reason,
            statut='OUVERT',
        )

        StatusService.update_status(open_item)

        EventBus.publish(DisputeCreatedEvent(
            dispute_id=dispute.id,
            open_item_id=open_item.id,
            montant=amount,
        ))

        return dispute

    @staticmethod
    def resolve_dispute(dispute: Litige, resolution: str) -> Litige:
        if dispute.statut == 'RESOLU':
            raise AlreadyResolved(
                f"Le litige {dispute.id} est déjà résolu."
            )

        dispute.statut = 'RESOLU'
        dispute.save(update_fields=['statut'])

        StatusService.update_status(dispute.poste_ouvert)

        EventBus.publish(DisputeResolvedEvent(
            dispute_id=dispute.id,
            open_item_id=dispute.poste_ouvert.id,
            resolution=resolution,
        ))

        return dispute
