from django.core.management.base import BaseCommand
from accounting.models import Account, JournalEntry, TransactionLine
from decimal import Decimal


class Command(BaseCommand):
    help = 'Populate the database with accounting data'

    def handle(self, *args, **options):
        # Clear existing data
        TransactionLine.objects.all().delete()
        JournalEntry.objects.all().delete()
        Account.objects.all().delete()

        # Create accounts
        accounts_data = [
            ('512000', 'Banque Principale', 5),
            ('513000', 'Banque Secondaire', 5),
            ('530000', 'Caisse', 5),
            ('411000', 'Clients', 4),
            ('310000', 'Matières premières', 3),
            ('320000', 'Produits en cours', 3),
            ('330000', 'Produits finis', 3),
            ('210000', 'Immobilisations corporelles', 2),
            ('401000', 'Fournisseurs', 4),
            ('421000', 'Salaires dus', 4),
            ('600000', 'Fournitures', 6),
            ('601000', 'Achats de matière première', 6),
            ('621000', 'Salaires', 6),
            ('641000', 'Charges sociales', 6),
            ('661000', 'Intérêts bancaires', 6),
            ('700000', 'Ventes de produits', 7),
            ('701000', 'Services', 7),
        ]

        accounts = {}
        for numero, intitule, classe in accounts_data:
            acc = Account.objects.create(
                numero=numero,
                intitule=intitule,
                classe=classe,
                type='',
                soldeInitial=Decimal('0.00')
            )
            accounts[numero] = acc

        # Create journal entries and transaction lines
        # Format: (numero_ecriture, date, libelle, [(compte_numero, debit, credit), ...])
        entries_data = [
            ('E001', '2025-01-05', 'Achat matière première Client A', 
             [('310000', 2500, 0), ('401000', 0, 2500)]),
            
            ('E002', '2025-01-08', 'Vente produits Client A', 
             [('411000', 5000, 0), ('700000', 0, 5000)]),
            
            ('E003', '2025-01-10', 'Encaissement Client A', 
             [('512000', 5000, 0), ('411000', 0, 5000)]),
            
            ('E004', '2025-01-12', 'Paiement fournisseur ABC', 
             [('401000', 2500, 0), ('512000', 0, 2500)]),
            
            ('E005', '2025-01-15', 'Salaires janvier', 
             [('621000', 12000, 0), ('512000', 0, 12000)]),
            
            ('E006', '2025-01-18', 'Achat matière première Client B', 
             [('310000', 3000, 0), ('401000', 0, 3000)]),
            
            ('E007', '2025-01-20', 'Vente produits Client B', 
             [('411000', 7500, 0), ('700000', 0, 7500)]),
            
            ('E008', '2025-01-22', 'Achat fournitures de bureau', 
             [('600000', 1200, 0), ('512000', 0, 1200)]),
            
            ('E009', '2025-01-25', 'Vente produits Client C', 
             [('411000', 4000, 0), ('700000', 0, 4000)]),
            
            ('E010', '2025-01-28', 'Paiement loyer bureau', 
             [('621000', 2500, 0), ('512000', 0, 2500)]),
            
            ('E011', '2025-02-02', 'Encaissement Client B (partiel)', 
             [('512000', 3750, 0), ('411000', 0, 3750)]),
            
            ('E012', '2025-02-05', 'Achat matière première Client C', 
             [('310000', 2200, 0), ('401000', 0, 2200)]),
            
            ('E013', '2025-02-08', 'Vente produits Client D', 
             [('411000', 6500, 0), ('700000', 0, 6500)]),
            
            ('E014', '2025-02-10', 'Paiement intérêts bancaires', 
             [('661000', 500, 0), ('512000', 0, 500)]),
            
            ('E015', '2025-02-15', 'Salaires février', 
             [('621000', 12000, 0), ('512000', 0, 12000)]),
            
            ('E016', '2025-02-18', 'Paiement fournisseur (matière)', 
             [('401000', 3000, 0), ('512000', 0, 3000)]),
            
            ('E017', '2025-02-22', 'Encaissement Client C', 
             [('512000', 2000, 0), ('411000', 0, 2000)]),
        ]

        for numero_ecriture, date, libelle, lines in entries_data:
            entry = JournalEntry.objects.create(
                numeroEcriture=numero_ecriture,
                date=date,
                libelle=libelle,
                reference='',
                nature=''
            )

            for account_numero, debit, credit in lines:
                account = accounts[account_numero]
                TransactionLine.objects.create(
                    journal_entry=entry,
                    account=account,
                    accountNumber=account.numero,
                    accountName=account.intitule,
                    debit=Decimal(debit),
                    credit=Decimal(credit),
                    percentage=0,
                )

        self.stdout.write(self.style.SUCCESS('✅ Data populated successfully!'))
        self.stdout.write(f'Created {Account.objects.count()} accounts')
        self.stdout.write(f'Created {JournalEntry.objects.count()} entries')
        self.stdout.write(f'Created {TransactionLine.objects.count()} transaction lines')