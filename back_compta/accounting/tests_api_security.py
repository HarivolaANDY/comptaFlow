from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Account, JournalEntry

User = get_user_model()


class AnonymousAccessTests(APITestCase):
	"""Aucune route comptable ne répond à un client non authentifié."""

	routes = [
		('get', '/api/accounts/'),
		('post', '/api/accounts/'),
		('get', '/api/entries/'),
		('post', '/api/entries/'),
		('post', '/api/accounts/import_pcg/'),
		('post', '/api/entries/import-excel/'),
		('post', '/api/entries/import-json/'),
		('post', '/api/entries/bulk-import/'),
	]

	def test_routes_require_authentication(self):
		for method, url in self.routes:
			with self.subTest(url=url, method=method):
				response = getattr(self.client, method)(url, {}, format='json')
				self.assertIn(
					response.status_code,
					(status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN),
					f'{method.upper()} {url} a répondu {response.status_code} sans authentification',
				)

	def test_anonymous_reads_nothing(self):
		Account.objects.create(numero='512', intitule='Banque', classe=5, type='Actif')
		self.assertEqual(self.client.get('/api/accounts/').status_code, 401)
		self.assertEqual(self.client.get('/api/entries/').status_code, 401)


class OwnerIsolationTests(APITestCase):
	"""Chaque utilisateur ne voit et ne modifie que ses propres données."""

	def setUp(self):
		self.alice = User.objects.create_user(
			email='alice@example.com', password='pass', role='admin-comptable'
		)
		self.bob = User.objects.create_user(
			email='bob@example.com', password='pass', role='admin-comptable'
		)
		self.alice_banque = Account.objects.create(
			owner=self.alice, numero='512', intitule='Banque Alice', classe=5, type='Actif'
		)
		self.alice_clients = Account.objects.create(
			owner=self.alice, numero='411', intitule='Clients Alice', classe=4, type='Actif'
		)
		self.bob_banque = Account.objects.create(
			owner=self.bob, numero='512', intitule='Banque Bob', classe=5, type='Actif'
		)
		self.bob_ventes = Account.objects.create(
			owner=self.bob, numero='701', intitule='Ventes Bob', classe=7, type='Produit'
		)

	def test_list_returns_only_own_accounts(self):
		self.client.force_authenticate(self.alice)

		response = self.client.get('/api/accounts/')

		self.assertEqual(response.status_code, 200)
		self.assertEqual(
			sorted(a['id'] for a in response.data),
			sorted([self.alice_banque.id, self.alice_clients.id]),
		)

	def test_foreign_account_is_unreachable_by_id(self):
		self.client.force_authenticate(self.alice)

		# Le détail d'un compte reprend la liste filtrée : le compte de Bob ne
		# doit pas apparaître dans la réponse.
		detail = self.client.get(f'/api/accounts/{self.bob_banque.id}/')
		self.assertEqual(detail.status_code, 200)
		self.assertNotIn(self.bob_banque.id, [account['id'] for account in detail.data])

		self.assertEqual(
			self.client.put(
				f'/api/accounts/{self.bob_banque.id}/', {'intitule': 'Pris'}, format='json'
			).status_code,
			404,
		)
		self.assertEqual(
			self.client.delete(f'/api/accounts/{self.bob_banque.id}/').status_code, 404
		)
		self.bob_banque.refresh_from_db()
		self.assertEqual(self.bob_banque.intitule, 'Banque Bob')

	def test_created_account_belongs_to_caller(self):
		self.client.force_authenticate(self.alice)

		response = self.client.post('/api/accounts/', {
			'numero': '401', 'intitule': 'Fournisseurs', 'classe': 4, 'type': 'Passif',
		}, format='json')

		self.assertEqual(response.status_code, 201)
		self.assertEqual(Account.objects.get(id=response.data['id']).owner, self.alice)

	def test_created_entry_belongs_to_caller(self):
		self.client.force_authenticate(self.alice)

		response = self.client.post('/api/entries/', {
			'date': '2026-01-05',
			'libelle': 'Vente',
			'numeroEcriture': 'E-ALICE',
			'lines': [
				{'account': self.alice_clients.id, 'debit': 100},
				{'account': self.alice_banque.id, 'credit': 100},
			],
		}, format='json')

		self.assertEqual(response.status_code, 201)
		self.assertEqual(JournalEntry.objects.get(id=response.data['id']).owner, self.alice)

	def test_entry_cannot_reference_foreign_account(self):
		self.client.force_authenticate(self.alice)

		response = self.client.post('/api/entries/', {
			'date': '2026-01-06',
			'libelle': 'Tentative',
			'numeroEcriture': 'E-INTRUS',
			'lines': [
				{'account': self.bob_banque.id, 'debit': 100},
				{'account': self.alice_clients.id, 'credit': 100},
			],
		}, format='json')

		self.assertEqual(response.status_code, 400)
		self.assertEqual(JournalEntry.objects.count(), 0)

	def test_list_returns_only_own_entries(self):
		JournalEntry.objects.create(
			owner=self.bob, date='2026-01-01', libelle='Chez Bob', numeroEcriture='E-BOB'
		)
		self.client.force_authenticate(self.alice)

		response = self.client.get('/api/entries/')

		self.assertEqual(response.status_code, 200)
		self.assertEqual(response.data, [])

	def test_foreign_entry_cannot_be_deleted(self):
		entry = JournalEntry.objects.create(
			owner=self.bob, date='2026-01-02', libelle='Chez Bob', numeroEcriture='E-BOB2'
		)
		self.client.force_authenticate(self.alice)

		self.assertEqual(self.client.delete(f'/api/entries/{entry.id}/').status_code, 404)
		self.assertTrue(JournalEntry.objects.filter(id=entry.id).exists())

	def test_json_import_cannot_use_foreign_account_numbers(self):
		self.client.force_authenticate(self.alice)

		# '701' n'existe que chez Bob : pour Alice le compte est introuvable.
		response = self.client.post('/api/entries/import-json/', [
			{'date': '05/01/2026', 'reference': 'R', 'numero_ecriture': 'E-IMP',
			 'libelle': 'Import', 'compte': '701', 'debit': 100, 'credit': 0},
			{'date': '05/01/2026', 'reference': 'R', 'numero_ecriture': 'E-IMP',
			 'libelle': 'Import', 'compte': '411', 'debit': 0, 'credit': 100},
		], format='json')

		self.assertEqual(response.status_code, 400)
		self.assertIn('701', response.data['warnings'][0])
		self.assertEqual(JournalEntry.objects.count(), 0)


class RoleRulesTests(APITestCase):
	"""permissions.py : lecture/création ouvertes, modification réservée à l'admin."""

	def setUp(self):
		self.comptable = User.objects.create_user(
			email='comptable@example.com', password='pass', role='comptable'
		)
		self.admin = User.objects.create_user(
			email='admin2@example.com', password='pass', role='admin-comptable'
		)
		self.account = Account.objects.create(
			owner=self.comptable, numero='512', intitule='Banque', classe=5, type='Actif'
		)
		self.admin_account = Account.objects.create(
			owner=self.admin, numero='512', intitule='Banque admin', classe=5, type='Actif'
		)

	def test_comptable_can_read_and_create(self):
		self.client.force_authenticate(self.comptable)

		self.assertEqual(self.client.get('/api/accounts/').status_code, 200)
		self.assertEqual(
			self.client.post('/api/accounts/', {
				'numero': '401', 'intitule': 'Fournisseurs', 'classe': 4, 'type': 'Passif',
			}, format='json').status_code,
			201,
		)

	def test_comptable_cannot_update_or_delete(self):
		self.client.force_authenticate(self.comptable)

		self.assertEqual(
			self.client.put(
				f'/api/accounts/{self.account.id}/', {'intitule': 'Modifié'}, format='json'
			).status_code,
			403,
		)
		self.assertEqual(
			self.client.delete(f'/api/accounts/{self.account.id}/').status_code, 403
		)

	def test_admin_can_update(self):
		self.client.force_authenticate(self.admin)

		response = self.client.put(
			f'/api/accounts/{self.admin_account.id}/', {'intitule': 'Modifié'}, format='json'
		)

		self.assertEqual(response.status_code, 200)
		self.admin_account.refresh_from_db()
		self.assertEqual(self.admin_account.intitule, 'Modifié')

	def test_comptable_cannot_update_entry(self):
		entry = JournalEntry.objects.create(
			owner=self.comptable, date='2026-01-03', libelle='L', numeroEcriture='E-1'
		)
		self.client.force_authenticate(self.comptable)

		response = self.client.put(f'/api/entries/{entry.id}/', {
			'date': '2026-01-03',
			'libelle': 'Modifiée',
			'numeroEcriture': 'E-1',
			'lines': [{'account': self.account.id, 'debit': 10},
			          {'account': self.account.id, 'credit': 10}],
		}, format='json')

		self.assertEqual(response.status_code, 403)
