# ===== PARTIE 1 : INITIALISER DJANGO =====
import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'back_compta.settings')
# ☝️ Dit à Django "utilise la config du fichier settings.py"
django.setup()

# ===== PARTIE 2 : IMPORTER LES MODÈLES =====
from accounting.models import Account, JournalEntry, TransactionLine
# ☝️ Récupération des modèles (les "tables") de la base de données
from datetime import datetime, timedelta

print("🔧 Création des données de test...\n")

# ========== PARTIE 3 :CRÉER DES COMPTES ==========

accounts_data = [
    {
        'numero': '512000',
        'intitule': 'Banque Principale',
        'type': 'Actif',
        'classe': 5,
        'soldeInitial': 5000.00
    },
    {
        'numero': '601000',
        'intitule': 'Achats de matière première',
        'type': 'Charge',
        'classe': 6,
        'soldeInitial': 0.00
    },
    {
        'numero': '701000',
        'intitule': 'Ventes de produits',
        'type': 'Produit',
        'classe': 7,
        'soldeInitial': 0.00
    }
]

created_accounts = {} #Dictionnaire vide pour stocker les comptes créés
for acc_data in accounts_data:
    account, created = Account.objects.get_or_create(
    # ☝️ "Récupère le compte OU le crée s'il existe pas"
    # C'est la clé : si on relance le script, ça crée pas les doublons    
        numero=acc_data['numero'],
        defaults={
            # ☝️ Si le compte n'existe pas, utilise ces valeurs
            'intitule': acc_data['intitule'],
            'type': acc_data['type'],
            'classe': acc_data['classe'],
            'soldeInitial': acc_data['soldeInitial']
        }
    )
    created_accounts[acc_data['numero']] = account # On sauvegarde le compte pour l'utiliser après
    status = "✅ Créé" if created else "⏭️ Existe déjà"
    print(f"{status} : {acc_data['intitule']}")

print("\n✅ Comptes prêts !\n")

# ========== PARTIE 4 : CRÉER DES ÉCRITURES ==========

entries_data = [
    {
        'date': datetime.now() - timedelta(days=5),
        'libelle': 'Achat de matière première',
        'reference': 'ACH001',
        'numeroEcriture': 'E001',
        'lines': [
            {
                'account_numero': '601000',
                'debit': 100.00,
                'credit': 0.00
            }
        ]
    },
    {
        'date': datetime.now() - timedelta(days=3),
        'libelle': 'Vente de produits',
        'reference': 'VEN001',
        'numeroEcriture': 'E002',
        'lines': [
            {
                'account_numero': '701000',
                'debit': 0.00,
                'credit': 500.00
            }
        ]
    },
    {
        'date': datetime.now() - timedelta(days=1),
        'libelle': 'Paiement fournisseur ABC',
        'reference': 'PAY001',
        'numeroEcriture': 'E003',
        'lines': [
            {
                'account_numero': '601000',
                'debit': 200.00,
                'credit': 0.00
            }
        ]
    },
    {
        'date': datetime.now(),
        'libelle': 'Encaissement client XYZ',
        'reference': 'ENC001',
        'numeroEcriture': 'E004',
        'lines': [
            {
                'account_numero': '701000',
                'debit': 0.00,
                'credit': 300.00
            }
        ]
    }
]

for entry_data in entries_data:
    # Créer l'écriture
    journal_entry, created = JournalEntry.objects.get_or_create(
        numeroEcriture=entry_data['numeroEcriture'],
        defaults={
            'date': entry_data['date'],
            'libelle': entry_data['libelle'],
            'reference': entry_data['reference']
        }
    )
    status = "✅ Créée" if created else "⏭️ Existe déjà"
    print(f"{status} : {entry_data['libelle']} ({entry_data['numeroEcriture']})")
    
    # Créer les lignes de transaction
    for line_data in entry_data['lines']:
        account = created_accounts[line_data['account_numero']]
        TransactionLine.objects.get_or_create(
            journal_entry=journal_entry,
            account=account,
            defaults={
                'debit': line_data['debit'],
                'credit': line_data['credit'],
                'accountNumber': account.numero,
                'accountName': account.intitule,
                'calculatedAmount': line_data['debit'] or line_data['credit']
            }
        )

print("\n✅ Données de test créées avec succès !")