from creance.models import PosteOuvert
from .exceptions import NegativeRemainingAmount
from .events import EventBus, OpenItemStatusChangedEvent

class StatusService:
    """Service de calcul et de transition des statuts des Postes Ouverts."""

    @staticmethod
    def determine_status(open_item: PosteOuvert) -> str:
        """
        Détermine le statut théorique du PosteOuvert en fonction de sa situation financière
        et des éléments liés (litiges, passations de perte).
        """
        if open_item.montant_restant < 0:
            raise NegativeRemainingAmount(
                f"Le montant restant du poste {open_item.id} ne peut pas être négatif (valeur: {open_item.montant_restant})."
            )

        # Si le poste a été annulé, ce statut est persistant et a priorité
        if open_item.statut == 'ANNULE':
            return 'ANNULE'

        # Si le poste a été passé en perte (irrécouvrable)
        if open_item.passations_perte.exists():
            return 'IRRECOUV'

        # Si le poste fait l'objet d'un litige actif (OUVERT ou EN_EXAMEN)
        if open_item.litiges.filter(statut__in=['OUVERT', 'EN_EXAMEN']).exists():
            return 'LITIGE'

        # Rapprochement financier
        if open_item.montant_restant == 0:
            return 'SOLDE'
        elif open_item.montant_restant == open_item.montant_original:
            return 'OUVERT'
        else:
            return 'PARTIEL'

    @classmethod
    def update_status(cls, open_item: PosteOuvert) -> str:
        """
        Calcule, applique et enregistre le nouveau statut d'un PosteOuvert.
        Publie un événement de domaine si le statut a changé.
        """
        old_status = open_item.statut
        new_status = cls.determine_status(open_item)

        if old_status != new_status:
            open_item.statut = new_status
            open_item.save(update_fields=['statut', 'updated_at'])
            
            # Publier l'événement de changement de statut
            EventBus.publish(OpenItemStatusChangedEvent(
                open_item_id=open_item.id,
                old_status=old_status,
                new_status=new_status
            ))

        return new_status
