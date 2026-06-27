from creance.models import DocumentFinancier
from .exceptions import (
    DocumentNotValidated,
    InvalidPartner,
    InvalidDocumentAmount,
    UnsupportedDocumentType
)

class ValidationService:
    """Service de validation des règles métier de l'OpenItem Engine."""

    @staticmethod
    def validate_document_for_open_item(document: DocumentFinancier) -> None:
        """
        Valide qu'un document financier remplit toutes les conditions
        pour générer un PosteOuvert.
        """
        # 1. Vérifier si le document est validé
        if document.statut != 'VALIDE':
            raise DocumentNotValidated(
                f"Le document {document.reference} doit être dans l'état VALIDE pour générer un PosteOuvert (statut actuel: {document.statut})."
            )

        # 2. Vérifier si le partenaire est actif
        if not document.partenaire.est_actif:
            raise InvalidPartner(
                f"Le partenaire {document.partenaire.nom} (code: {document.partenaire.code}) est inactif."
            )

        # 3. Vérifier que le montant total est positif et non nul
        if document.montant_total <= 0:
            raise InvalidDocumentAmount(
                f"Le montant total du document {document.reference} doit être strictement supérieur à zéro (montant: {document.montant_total})."
            )

        # 4. Vérifier si le type de document est supporté
        supported_types = ['FACTURE', 'AVOIR', 'ACOMPTE', 'FACTURE_FOURNISSEUR', 'AJUSTEMENT']
        if document.type_document not in supported_types:
            raise UnsupportedDocumentType(
                f"Le type de document '{document.type_document}' n'est pas pris en charge par le OpenItem Engine."
            )
