from dataclasses import dataclass, field
from datetime import datetime, date
from typing import Any, Callable, Dict, List, Type
from decimal import Decimal

@dataclass(frozen=True)
class DomainEvent:
    """Classe de base pour tous les événements de domaine."""
    timestamp: datetime = field(default_factory=datetime.now, init=False)


@dataclass(frozen=True)
class OpenItemCreatedEvent(DomainEvent):
    open_item_id: int
    document_id: int
    partenaire_id: int
    montant: Decimal


@dataclass(frozen=True)
class OpenItemCancelledEvent(DomainEvent):
    open_item_id: int
    reason: str


@dataclass(frozen=True)
class OpenItemReopenedEvent(DomainEvent):
    open_item_id: int


@dataclass(frozen=True)
class OpenItemStatusChangedEvent(DomainEvent):
    open_item_id: int
    old_status: str
    new_status: str


@dataclass(frozen=True)
class RemainingAmountUpdatedEvent(DomainEvent):
    open_item_id: int
    old_remaining: Decimal
    new_remaining: Decimal


@dataclass(frozen=True)
class PaymentAllocatedEvent(DomainEvent):
    allocation_id: int
    payment_id: int
    open_item_id: int
    montant: Decimal


@dataclass(frozen=True)
class AllocationRemovedEvent(DomainEvent):
    allocation_id: int
    payment_id: int
    open_item_id: int
    montant: Decimal


@dataclass(frozen=True)
class PaymentReversedEvent(DomainEvent):
    payment_id: int
    reason: str


@dataclass(frozen=True)
class DisputeCreatedEvent(DomainEvent):
    dispute_id: int
    open_item_id: int
    montant: Decimal


@dataclass(frozen=True)
class DisputeResolvedEvent(DomainEvent):
    dispute_id: int
    open_item_id: int
    resolution: str


@dataclass(frozen=True)
class ProvisionEvaluatedEvent(DomainEvent):
    evaluation_id: int
    open_item_id: int
    taux_risque: Decimal


@dataclass(frozen=True)
class ProvisionEntryCreatedEvent(DomainEvent):
    ecriture_id: int
    evaluation_id: int
    journal_entry_id: int


@dataclass(frozen=True)
class OpenItemWrittenOffEvent(DomainEvent):
    passation_perte_id: int
    open_item_id: int
    montant: Decimal


@dataclass(frozen=True)
class ReminderCreatedEvent(DomainEvent):
    relance_id: int
    open_item_id: int
    niveau: int


@dataclass(frozen=True)
class AgingComputedEvent(DomainEvent):
    open_item_id: int
    days_overdue: int
    bucket: str


@dataclass(frozen=True)
class SnapshotCreatedEvent(DomainEvent):
    snapshot_id: int
    open_item_id: int
    snapshot_date: date


@dataclass(frozen=True)
class PartnerSnapshotCreatedEvent(DomainEvent):
    snapshot_id: int
    partenaire_id: int
    snapshot_date: date


class EventBus:
    """Bus d'événements simple, synchrone et en pur Python pour découpler le moteur."""
    _listeners: Dict[Type[DomainEvent], List[Callable[[Any], None]]] = {}

    @classmethod
    def subscribe(cls, event_type: Type[DomainEvent], listener: Callable[[Any], None]) -> None:
        """Enregistre un écouteur (listener) pour un type d'événement donné."""
        if event_type not in cls._listeners:
            cls._listeners[event_type] = []
        cls._listeners[event_type].append(listener)

    @classmethod
    def publish(cls, event: DomainEvent) -> None:
        """Publie un événement à tous les écouteurs enregistrés."""
        event_type = type(event)
        if event_type in cls._listeners:
            for listener in cls._listeners[event_type]:
                listener(event)

    @classmethod
    def clear(cls) -> None:
        """Réinitialise tous les abonnements (utile pour les tests unitaires)."""
        cls._listeners.clear()
