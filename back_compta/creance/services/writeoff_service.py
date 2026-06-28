from datetime import date
from django.db import transaction
from accounting.models import Account, JournalEntry, TransactionLine
from creance.models import PassationPerte, PosteOuvert
from .exceptions import AlreadyWrittenOff, JournalEntryCreationFailed, HasPendingDispute
from .events import EventBus, OpenItemWrittenOffEvent
from .status_service import StatusService


class WriteOffService:

    @staticmethod
    def write_off(open_item: PosteOuvert, reason: str, user=None) -> PassationPerte:
        if open_item.statut == 'IRRECOUV':
            raise AlreadyWrittenOff(
                f"Le poste ouvert {open_item.id} est déjà passé en perte."
            )
        if open_item.statut == 'LITIGE':
            raise HasPendingDispute(
                f"Le poste ouvert {open_item.id} a un litige en cours."
            )

        try:
            compte_perte = Account.objects.get(numero='654000')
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
                libelle=f"Passation en perte - {open_item.document_source.reference}",
                reference=f"WO-{open_item.id}-{now.isoformat()}",
                numeroEcriture=f"WO/{now.year}/{open_item.id}",
                nature='PERTE',
                statut='POSTE',
            )
            TransactionLine.objects.create(
                journal_entry=journal,
                account=compte_perte,
                accountNumber=compte_perte.numero,
                accountName=compte_perte.intitule,
                debit=open_item.montant_restant,
                credit=0,
                nature='PERTE',
            )
            TransactionLine.objects.create(
                journal_entry=journal,
                account=compte_provision,
                accountNumber=compte_provision.numero,
                accountName=compte_provision.intitule,
                debit=0,
                credit=open_item.montant_restant,
                nature='PERTE',
            )

            passation = PassationPerte.objects.create(
                poste_ouvert=open_item,
                ecriture_journal=journal,
                montant=open_item.montant_restant,
                motif=reason,
                date_passation=now,
            )

            StatusService.update_status(open_item)

        EventBus.publish(OpenItemWrittenOffEvent(
            passation_perte_id=passation.id,
            open_item_id=open_item.id,
            montant=open_item.montant_restant,
        ))

        return passation
