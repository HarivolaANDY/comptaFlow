from dataclasses import dataclass, field
from decimal import Decimal
from datetime import date
from typing import Optional, List

@dataclass(frozen=True)
class CreateOpenItemCommand:
    document_id: int


@dataclass(frozen=True)
class CancelOpenItemCommand:
    open_item_id: int
    reason: str


@dataclass(frozen=True)
class ReopenOpenItemCommand:
    open_item_id: int


@dataclass(frozen=True)
class AllocatePaymentCommand:
    payment_id: int
    open_item_id: int
    amount: Decimal
    allocation_date: date
    user_id: Optional[int] = None
    notes: Optional[str] = ""


@dataclass(frozen=True)
class RemoveAllocationCommand:
    allocation_id: int


@dataclass(frozen=True)
class ReversePaymentCommand:
    payment_id: int
    reason: str


@dataclass(frozen=True)
class UpdateRemainingAmountCommand:
    open_item_id: int


@dataclass(frozen=True)
class UpdateStatusCommand:
    open_item_id: int


@dataclass(frozen=True)
class CreateDisputeCommand:
    open_item_id: int
    amount: Decimal
    reason: str


@dataclass(frozen=True)
class ResolveDisputeCommand:
    dispute_id: int
    resolution: str


@dataclass(frozen=True)
class EvaluateProvisionCommand:
    open_item_id: int
    risk_rate: Decimal  # Taux en pourcentage, ex: 50.00 pour 50%
    notes: Optional[str] = ""


@dataclass(frozen=True)
class CreateProvisionEntryCommand:
    evaluation_id: int


@dataclass(frozen=True)
class WriteOffCommand:
    open_item_id: int
    reason: str


@dataclass(frozen=True)
class ComputeAgingCommand:
    open_item_id: int
    reference_date: date


@dataclass(frozen=True)
class GenerateRemindersCommand:
    reference_date: date


@dataclass(frozen=True)
class CreateSnapshotCommand:
    open_item_id: int
    snapshot_date: date


@dataclass(frozen=True)
class CreatePartnerSnapshotCommand:
    partenaire_id: int
    snapshot_date: date


@dataclass(frozen=True)
class LigneFactureInput:
    description: str
    quantite: Decimal
    prix_unitaire: Decimal
    taux_taxe: Decimal


@dataclass(frozen=True)
class CreateInvoiceWithOpenItemCommand:
    partenaire_id: int
    reference: str
    date_emission: date
    date_echeance: date
    montant_ht: Decimal
    montant_taxe: Decimal
    montant_total: Decimal
    devise: str
    notes: Optional[str]
    lignes: List[LigneFactureInput] = field(default_factory=list)
