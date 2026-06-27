from decimal import Decimal
from django.db.models import Sum

from creance.models import DocumentFinancier, Paiement, PosteOuvert
from .exceptions import (
    DocumentNotValidated,
    InvalidPartner,
    InvalidDocumentAmount,
    UnsupportedDocumentType,
    PaymentNotConfirmed,
    PartnerMismatch,
    NegativeAmount,
    AlreadyCancelled,
    AlreadyWrittenOff,
    AlreadySettled,
    AmountExceedsRemaining,
    PaymentTooLarge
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

    @staticmethod
    def validate_payment_for_allocation(payment: Paiement, open_item: PosteOuvert, amount: Decimal) -> None:
        """
        Vérifie qu'un paiement, un poste ouvert et un montant d'allocation satisfont les règles métier.
        """
        # 1. Vérifier si le paiement est CONFIRME
        if payment.statut != 'CONFIRME':
            raise PaymentNotConfirmed(
                f"Le paiement {payment.reference} doit être à l'état CONFIRME pour pouvoir allouer (statut actuel: {payment.statut})."
            )

        # 2. Vérifier si le partenaire correspond
        if payment.partenaire_id != open_item.partenaire_id:
            raise PartnerMismatch(
                f"Incohérence de partenaire : paiement ({payment.partenaire.nom}) vs poste ouvert ({open_item.partenaire.nom})."
            )

        # 3. Vérifier si le montant à allouer est positif
        if amount <= 0:
            raise NegativeAmount(
                f"Le montant de l'allocation doit être strictement supérieur à zéro (montant: {amount})."
            )

        # 4. Vérifier si le poste ouvert n'est ni ANNULE ni IRRECOUV
        if open_item.statut == 'ANNULE':
            raise AlreadyCancelled(
                f"Le poste ouvert {open_item.id} est annulé, aucune allocation n'est possible."
            )
        if open_item.statut == 'IRRECOUV':
            raise AlreadyWrittenOff(
                f"Le poste ouvert {open_item.id} est passé en perte, aucune allocation n'est possible."
            )

        # 5. Vérifier que le poste ouvert n'est pas déjà soldé
        if open_item.montant_restant <= 0:
            raise AlreadySettled(
                f"Le poste ouvert {open_item.id} est déjà soldé."
            )

        # 6. Vérifier que l'allocation ne dépasse pas le montant restant du poste ouvert
        if amount > open_item.montant_restant:
            raise AmountExceedsRemaining(
                f"Le montant de l'allocation ({amount}) dépasse le montant restant du poste ouvert ({open_item.montant_restant})."
            )

        # 7. Vérifier que le total alloué pour ce paiement ne dépasse pas le montant du paiement
        total_allocated_already = payment.affectations.aggregate(
            total=Sum('montant_affecte')
        )['total'] or Decimal('0.00')

        if total_allocated_already + amount > payment.montant:
            raise PaymentTooLarge(
                f"Le montant total des allocations ({total_allocated_already + amount}) dépasserait le montant du paiement ({payment.montant})."
            )
