from decimal import Decimal
from datetime import date
from django.db import transaction
from accounting.models import Account, JournalEntry, TransactionLine
from creance.models import EvaluationProvision, EcritureProvision, PosteOuvert
from .exceptions import AlreadyWrittenOff, JournalEntryCreationFailed
from .events import EventBus, ProvisionEvaluatedEvent, ProvisionEntryCreatedEvent


class ProvisionService:

    @staticmethod
    def evaluate_provision(open_item: PosteOuvert, risk_rate: Decimal, notes: str = "") -> EvaluationProvision:
        if open_item.statut == 'IRRECOUV':
            raise AlreadyWrittenOff(
                f"Le poste ouvert {open_item.id} est déjà passé en perte."
            )

        montant_calcule = (open_item.montant_restant * risk_rate / Decimal('100')).quantize(Decimal('0.01'))

        evaluation = EvaluationProvision.objects.create(
            poste_ouvert=open_item,
            date_evaluation=date.today(),
            taux_risque=risk_rate,
            montant_calcule=montant_calcule,
            notes=notes,
        )

        EventBus.publish(ProvisionEvaluatedEvent(
            evaluation_id=evaluation.id,
            open_item_id=open_item.id,
            taux_risque=risk_rate,
        ))

        return evaluation

    @staticmethod
    def create_provision_entry(evaluation: EvaluationProvision, user=None) -> EcritureProvision:
        try:
            compte_dotation = Account.objects.get(numero='681500')
            compte_provision = Account.objects.get(numero='491000')
        except Account.DoesNotExist as e:
            raise JournalEntryCreationFailed(
                f"Compte comptable requis introuvable : {e}"
            )

        with transaction.atomic():
            now = date.today()
            journal = JournalEntry.objects.create(
                owner=user,
                date=now,
                libelle=f"Provision - Poste {evaluation.poste_ouvert.id} ({evaluation.taux_risque}%)",
                reference=f"PROV-{evaluation.id}-{now.isoformat()}",
                numeroEcriture=f"PROV/{now.year}/{evaluation.id}",
                nature='PROVISION',
                statut='POSTE',
            )
            TransactionLine.objects.create(
                journal_entry=journal,
                account=compte_dotation,
                accountNumber=compte_dotation.numero,
                accountName=compte_dotation.intitule,
                debit=evaluation.montant_calcule,
                credit=0,
                nature='DOTATION',
            )
            TransactionLine.objects.create(
                journal_entry=journal,
                account=compte_provision,
                accountNumber=compte_provision.numero,
                accountName=compte_provision.intitule,
                debit=0,
                credit=evaluation.montant_calcule,
                nature='PROVISION',
            )

            ecriture = EcritureProvision.objects.create(
                evaluation=evaluation,
                ecriture_journal=journal,
                montant=evaluation.montant_calcule,
            )

        EventBus.publish(ProvisionEntryCreatedEvent(
            ecriture_id=ecriture.id,
            evaluation_id=evaluation.id,
            journal_entry_id=journal.id,
        ))

        return ecriture
