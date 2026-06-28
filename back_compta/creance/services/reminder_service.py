from datetime import date
from typing import List
from creance.models import PosteOuvert, Relance
from .aging_service import AgingService
from .events import EventBus, ReminderCreatedEvent


class ReminderService:

    @staticmethod
    def generate_reminders(reference_date: date) -> List[Relance]:
        created = []

        overdue_items = PosteOuvert.objects.filter(
            statut__in=['OUVERT', 'PARTIEL'],
            date_echeance__lt=reference_date,
        )

        for open_item in overdue_items:
            aging = AgingService.compute_aging(open_item, reference_date)
            niveau = aging.days_overdue // 30 + 1

            existing = open_item.relances.filter(niveau=niveau).exists()
            if existing:
                continue

            relance = Relance.objects.create(
                poste_ouvert=open_item,
                niveau=niveau,
                canal='EMAIL',
                prevu_le=reference_date,
                notes=f"Relance niveau {niveau} - {aging.days_overdue} jours de retard",
            )

            EventBus.publish(ReminderCreatedEvent(
                relance_id=relance.id,
                open_item_id=open_item.id,
                niveau=niveau,
            ))

            created.append(relance)

        return created
