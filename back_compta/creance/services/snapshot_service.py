from datetime import date
from decimal import Decimal
from django.db.models import Sum
from creance.models import (
    PosteOuvert, Partenaire,
    HistoriquePosteOuvert, HistoriqueSoldePartenaire,
)
from .aging_service import AgingService
from .events import EventBus, SnapshotCreatedEvent, PartnerSnapshotCreatedEvent


class SnapshotService:

    @staticmethod
    def create_snapshot(open_item: PosteOuvert, snapshot_date: date) -> HistoriquePosteOuvert:
        aging = AgingService.compute_aging(open_item, snapshot_date)

        existing = open_item.historiques.filter(date_snapshot=snapshot_date).first()
        if existing:
            return existing

        snapshot = HistoriquePosteOuvert.objects.create(
            poste_ouvert=open_item,
            date_snapshot=snapshot_date,
            montant_restant=open_item.montant_restant,
            jours_anciennete=aging.days_overdue,
            statut=open_item.statut,
        )

        EventBus.publish(SnapshotCreatedEvent(
            snapshot_id=snapshot.id,
            open_item_id=open_item.id,
            snapshot_date=snapshot_date,
        ))

        return snapshot

    @staticmethod
    def create_partner_snapshot(partenaire: Partenaire, snapshot_date: date) -> HistoriqueSoldePartenaire:
        postes = partenaire.postes_ouverts.exclude(statut='ANNULE')

        total_creances = postes.filter(
            type__in=['CREANCE', 'AVOIR', 'ACOMPTE', 'AJUSTEMENT'],
        ).aggregate(total=Sum('montant_restant'))['total'] or Decimal('0.00')

        total_dettes = postes.filter(
            type='DETTE',
        ).aggregate(total=Sum('montant_restant'))['total'] or Decimal('0.00')

        solde_net = total_creances - total_dettes

        snapshot = HistoriqueSoldePartenaire.objects.create(
            partenaire=partenaire,
            date_snapshot=snapshot_date,
            total_creances=total_creances,
            total_dettes=total_dettes,
            solde_net=solde_net,
        )

        EventBus.publish(PartnerSnapshotCreatedEvent(
            snapshot_id=snapshot.id,
            partenaire_id=partenaire.id,
            snapshot_date=snapshot_date,
        ))

        return snapshot
