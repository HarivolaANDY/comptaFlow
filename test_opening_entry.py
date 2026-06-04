#!/usr/bin/env python
"""
Test rapide : Vérifier que la création d'une écriture d'ouverture fonctionne.
Exécution: cd back_compta && python ../test_opening_entry.py
"""
import os
import sys
import django

# Setup Django
sys.path.insert(0, 'back_compta')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'back_compta.settings')
django.setup()

from accounting.models import Account, JournalEntry, TransactionLine
from decimal import Decimal
from datetime import date

def test_opening_entry():
    print("\n=== TEST: Création d'écriture d'ouverture ===\n")
    
    # Nettoyer les données de test précédentes
    Account.objects.filter(numero__startswith='TEST_').delete()
    
    # Test 1: Créer un compte Actif avec solde initial positif
    print("1. Créant compte Actif (Banque) avec solde 5000€...")
    account = Account.objects.create(
        numero='TEST_512',
        intitule='Banque Test',
        classe=5,
        type='Actif',
        nature='débiteur',
        soldeInitial=Decimal('5000.00'),
        owner=None,
    )
    print(f"   ✓ Compte créé: {account.numero} - Solde: {account.soldeInitial}")
    
    # Vérifier que l'écriture d'ouverture a été créée
    opening_entries = JournalEntry.objects.filter(
        reference=account.numero,
        nature='Ouverture'
    )
    print(f"   ✓ Écritures d'ouverture trouvées: {opening_entries.count()}")
    
    if opening_entries.exists():
        entry = opening_entries.first()
        print(f"     - Numéro: {entry.numeroEcriture}")
        print(f"     - Date: {entry.date}")
        print(f"     - Libellé: {entry.libelle}")
        print(f"     - Lignes: {entry.lines.count()}")
        
        total_debit = sum(Decimal(line.debit or 0) for line in entry.lines.all())
        total_credit = sum(Decimal(line.credit or 0) for line in entry.lines.all())
        print(f"     - Total Débit: {total_debit}")
        print(f"     - Total Crédit: {total_credit}")
        print(f"     - Équilibrée: {'✓' if total_debit == total_credit else '✗'}")
    
    # Test 2: Créer un compte Passif avec solde initial positif (doit aller en crédit)
    print("\n2. Créant compte Passif (Dettes) avec solde 3000€...")
    account2 = Account.objects.create(
        numero='TEST_401',
        intitule='Fournisseurs Test',
        classe=4,
        type='Passif',
        nature='créditeur',
        soldeInitial=Decimal('3000.00'),
        owner=None,
    )
    print(f"   ✓ Compte créé: {account2.numero} - Solde: {account2.soldeInitial}")
    
    opening_entries2 = JournalEntry.objects.filter(
        reference=account2.numero,
        nature='Ouverture'
    )
    if opening_entries2.exists():
        entry2 = opening_entries2.first()
        print(f"     - Numéro: {entry2.numeroEcriture}")
        for i, line in enumerate(entry2.lines.all(), 1):
            print(f"     - Ligne {i}: {line.account.intitule} - D:{line.debit or 0} C:{line.credit or 0}")
    
    # Test 3: Créer un compte avec solde initial négatif
    print("\n3. Créant compte Actif avec solde -1000€ (inverse normal)...")
    account3 = Account.objects.create(
        numero='TEST_371',
        intitule='Stocks Test',
        classe=3,
        type='Actif',
        nature='débiteur',
        soldeInitial=Decimal('-1000.00'),
        owner=None,
    )
    print(f"   ✓ Compte créé: {account3.numero} - Solde: {account3.soldeInitial}")
    
    opening_entries3 = JournalEntry.objects.filter(
        reference=account3.numero,
        nature='Ouverture'
    )
    if opening_entries3.exists():
        entry3 = opening_entries3.first()
        for i, line in enumerate(entry3.lines.all(), 1):
            print(f"     - Ligne {i}: {line.account.intitule} - D:{line.debit or 0} C:{line.credit or 0}")
    
    print("\n✓ Test terminé!\n")

if __name__ == '__main__':
    test_opening_entry()
