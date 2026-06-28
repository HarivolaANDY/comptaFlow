from dataclasses import dataclass
from datetime import date
from typing import Optional
from creance.models import PosteOuvert
from .events import EventBus, AgingComputedEvent


@dataclass(frozen=True)
class AgingResult:
    days_overdue: int
    bucket: str
    is_overdue: bool


class AgingService:

    @classmethod
    def compute_aging(cls, open_item: PosteOuvert, reference_date: Optional[date] = None) -> AgingResult:
        if reference_date is None:
            reference_date = date.today()

        if open_item.date_echeance is None:
            result = AgingResult(days_overdue=0, bucket='0', is_overdue=False)
        else:
            days_overdue = max(0, (reference_date - open_item.date_echeance).days)
            is_overdue = days_overdue > 0
            bucket = cls.get_bucket(days_overdue)
            result = AgingResult(days_overdue=days_overdue, bucket=bucket, is_overdue=is_overdue)

        EventBus.publish(AgingComputedEvent(
            open_item_id=open_item.id,
            days_overdue=result.days_overdue,
            bucket=result.bucket,
        ))

        return result

    @staticmethod
    def get_bucket(days_overdue: int) -> str:
        if days_overdue >= 180:
            return '180+'
        if days_overdue >= 96:
            return '96'
        if days_overdue >= 42:
            return '42'
        if days_overdue >= 15:
            return '15'
        return '0'
