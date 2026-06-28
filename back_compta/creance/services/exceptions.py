class OpenItemException(Exception):
    """Exception de base pour toutes les erreurs du moteur OpenItem Engine."""
    pass


# --- Validation Exceptions ---
class ValidationException(OpenItemException):
    """Exception levée lors d'une validation métier échouée."""
    pass

class PaymentNotConfirmed(ValidationException):
    """Le paiement n'est pas dans l'état CONFIRME."""
    pass

class PaymentTooLarge(ValidationException):
    """Le montant des allocations dépasse le montant total du paiement."""
    pass

class DocumentNotValidated(ValidationException):
    """Le document financier n'est pas validé."""
    pass

class InvalidPartner(ValidationException):
    """Le partenaire associé au document ou paiement n'est pas valide/actif."""
    pass

class InvalidDocumentAmount(ValidationException):
    """Le montant du document est invalide (ex: <= 0)."""
    pass

class UnsupportedDocumentType(ValidationException):
    """Le type de document financier n'est pas pris en charge."""
    pass

class NegativeAmount(ValidationException):
    """Le montant de l'opération est négatif ou nul."""
    pass

class AmountTooLarge(ValidationException):
    """Le montant contesté dépasse le montant restant du poste ouvert."""
    pass

class CurrencyMismatch(ValidationException):
    """Incohérence de devise entre le paiement et le poste ouvert."""
    pass


# --- State Exceptions ---
class StateException(OpenItemException):
    """Exception levée en cas d'incohérence d'état de l'OpenItem."""
    pass

class AlreadySettled(StateException):
    """Le poste ouvert est déjà soldé."""
    pass

class AlreadyCancelled(StateException):
    """Le poste ouvert est déjà annulé."""
    pass

class AlreadyWrittenOff(StateException):
    """Le poste ouvert est déjà passé en perte (écritures irrécouvrables)."""
    pass

class AlreadyDisputed(StateException):
    """Le poste ouvert est déjà marqué en litige."""
    pass

class AlreadyResolved(StateException):
    """Le litige est déjà résolu."""
    pass

class ClosedOpenItem(StateException):
    """Le poste ouvert est clôturé et ne peut plus être modifié."""
    pass

class NotCancelled(StateException):
    """L'opération requiert que le poste ouvert soit annulé au préalable."""
    pass

class AlreadyOpen(StateException):
    """Le poste ouvert est déjà dans l'état OUVERT."""
    pass

class HasPendingDispute(StateException):
    """Le poste ouvert a un litige en cours non résolu."""
    pass


# --- Allocation Exceptions ---
class AllocationException(OpenItemException):
    """Exception levée lors des opérations d'allocation/rapprochement."""
    pass

class AmountExceedsRemaining(AllocationException):
    """Le montant de l'allocation dépasse le montant restant du poste ouvert."""
    pass

class PartnerMismatch(AllocationException):
    """Le partenaire du paiement ne correspond pas à celui du poste ouvert."""
    pass

class AllocationNotFound(AllocationException):
    """L'affectation de paiement spécifiée n'a pas été trouvée."""
    pass

class AlreadyReversed(AllocationException):
    """L'allocation ou le paiement a déjà été extourné (annulé)."""
    pass

class HasAllocations(AllocationException):
    """L'opération est impossible car le poste ouvert possède déjà des allocations actives."""
    pass


# --- Accounting Exceptions ---
class AccountingException(OpenItemException):
    """Exception levée lors d'erreurs d'intégration comptable."""
    pass

class JournalEntryCreationFailed(AccountingException):
    """La création de la pièce comptable a échoué."""
    pass

class NegativeRemainingAmount(AccountingException):
    """Le montant restant calculé est négatif, ce qui est strictement interdit."""
    pass


class SnapshotAlreadyExists(OpenItemException):
    """Un snapshot existe déjà pour ce poste ou partenaire à cette date."""
    pass
