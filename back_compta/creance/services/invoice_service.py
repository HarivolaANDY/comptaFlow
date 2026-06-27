from creance.models import PosteOuvert, DocumentFinancier
from .validation_service import ValidationService
from .events import EventBus, OpenItemCreatedEvent

class InvoiceService:
    """Service de traitement des documents financiers (factures, avoirs, acomptes)."""

    @staticmethod
    def create_open_item_from_document(document: DocumentFinancier) -> PosteOuvert:
        """
        Génère un PosteOuvert à partir d'un document financier validé.
        """
        # Validation métier du document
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
