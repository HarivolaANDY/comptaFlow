from io import StringIO

from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient
from django.contrib.auth import get_user_model

from .models import Account, JournalEntry

User = get_user_model()


class OpeningEntryTests(TestCase):
	"""L'écriture INITIAL est l'unique source de vérité des soldes d'ouverture."""

	def setUp(self):
		self.client = APIClient()
		# La mise à jour d'un compte passe par PUT, réservé aux admin-comptable
		# (accounting/permissions.py) ; c'est ce rôle qu'exercent ces tests.
		self.user = User.objects.create_user(email='o@example.com', password='pass', role='admin-comptable')
		self.client.force_authenticate(self.user)

	def create_account(self, numero='512', solde='5000.00'):
		response = self.client.post('/api/accounts/', {
			'numero': numero,
			'intitule': f'Compte {numero}',
			'classe': int(numero[0]),
			'type': 'Actif',
			'soldeInitial': solde,
		}, format='json')
		self.assertEqual(response.status_code, 201)
		return Account.objects.get(numero=numero)

	def opening_entries(self, account):
		return JournalEntry.objects.filter(numeroEcriture=f'INITIAL-{account.id}')

	def test_create_makes_one_balanced_entry(self):
		account = self.create_account()
		entries = self.opening_entries(account)
		self.assertEqual(entries.count(), 1)

		lines = entries.first().lines.all()
		self.assertEqual(entries.first().lines.count(), 2)
		self.assertEqual(sum(l.debit or 0 for l in lines), 5000)
		self.assertEqual(sum(l.credit or 0 for l in lines), 5000)
		self.assertTrue(Account.objects.filter(numero='1061').exists())

	def test_zero_balance_creates_no_entry(self):
		account = self.create_account(solde='0')
		self.assertEqual(self.opening_entries(account).count(), 0)

	def test_update_replaces_entry_instead_of_duplicating(self):
		account = self.create_account()

		response = self.client.put(
			f'/api/accounts/{account.id}/', {'soldeInitial': '8000.00'}, format='json'
		)

		self.assertEqual(response.status_code, 200)
		entries = self.opening_entries(account)
		self.assertEqual(entries.count(), 1)
		self.assertEqual(entries.first().lines.get(account=account).debit, 8000)

	def test_zeroing_balance_removes_entry(self):
		account = self.create_account()

		self.client.put(f'/api/accounts/{account.id}/', {'soldeInitial': '0'}, format='json')

		self.assertEqual(self.opening_entries(account).count(), 0)

	def test_pcg_import_creates_opening_entry(self):
		response = self.client.post('/api/accounts/import_pcg/', [
			{
				'numero': '411',
				'intitule': 'Clients',
				'classe': 4,
				'type': 'Actif',
				'soldeInitial': 1200,
			},
		], format='json')

		self.assertEqual(response.status_code, 200)
		account = Account.objects.get(numero='411')
		self.assertEqual(self.opening_entries(account).count(), 1)


class SyncOpeningEntriesCommandTests(TestCase):
	"""La commande répare les comptes dont le solde a été modifié sans écriture."""

	def make_legacy_account(self):
		# Compte créé directement en base : aucune écriture d'ouverture, comme
		# avant le correctif (le champ seul portait le solde).
		return Account.objects.create(
			numero='512', intitule='Banque', classe=5, type='Actif', soldeInitial=3000,
		)

	def opening_entries(self, account):
		return JournalEntry.objects.filter(numeroEcriture=f'INITIAL-{account.id}')

	def run_command(self, *args):
		out = StringIO()
		call_command('sync_opening_entries', *args, stdout=out)
		return out.getvalue()

	def test_creates_missing_entry(self):
		account = self.make_legacy_account()
		self.assertEqual(self.opening_entries(account).count(), 0)

		self.run_command()

		self.assertEqual(self.opening_entries(account).count(), 1)

	def test_dry_run_changes_nothing(self):
		account = self.make_legacy_account()

		output = self.run_command('--dry-run')

		self.assertIn('Simulation', output)
		self.assertEqual(self.opening_entries(account).count(), 0)

	def test_second_run_is_a_no_op(self):
		account = self.make_legacy_account()
		self.run_command()
		entry_id = self.opening_entries(account).get().id

		output = self.run_command()

		self.assertEqual(self.opening_entries(account).get().id, entry_id)
		self.assertIn('créées : 0, corrigées : 0, supprimées : 0', output)

	def test_removes_stale_entry(self):
		account = self.make_legacy_account()
		self.run_command()

		account.soldeInitial = 0
		account.save()
		self.run_command()

		self.assertEqual(self.opening_entries(account).count(), 0)
