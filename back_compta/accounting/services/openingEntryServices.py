"""Écriture d'ouverture : unique source de vérité des soldes initiaux.

L'écriture INITIAL-<id> porte le solde initial du compte et sa contrepartie sur
le compte 1061 « Bilan initial ». Toute lecture de solde doit passer par elle,
jamais par le champ `Account.soldeInitial` qui n'est que la valeur déclarée.
"""
from datetime import date

from django.db import transaction

from ..models import Account, JournalEntry, TransactionLine

BACKING_ACCOUNT_NUMBER = '1061'


def opening_entry_numero(account):
	return f'INITIAL-{account.id}'


def _amounts(solde):
	"""Montant de chaque côté de l'écriture, en (débit, crédit)."""
	amount = abs(solde)
	if solde > 0:
		return (amount, 0), (0, amount)
	return (0, amount), (amount, 0)


def _is_in_sync(account, entry):
	"""L'écriture porte-t-elle exactement le solde déclaré et sa contrepartie ?"""
	backing_account = Account.objects.filter(
		numero=BACKING_ACCOUNT_NUMBER, owner=account.owner
	).first()
	if backing_account is None:
		return False

	account_side, bilan_side = _amounts(account.soldeInitial)
	expected = sorted([
		(account.id, *account_side),
		(backing_account.id, *bilan_side),
	])
	actual = sorted(
		(line.account_id, line.debit or 0, line.credit or 0)
		for line in entry.lines.all()
	)

	return actual == expected


def opening_entry_status(account):
	"""'unchanged', 'created', 'updated' ou 'deleted' selon l'écart constaté."""
	entries = list(JournalEntry.objects.filter(
		numeroEcriture=opening_entry_numero(account), owner=account.owner
	))

	if account.soldeInitial == 0:
		return 'deleted' if entries else 'unchanged'
	if not entries:
		return 'created'
	if len(entries) > 1 or not _is_in_sync(account, entries[0]):
		return 'updated'
	return 'unchanged'


def sync_opening_entry(account):
	"""Aligne l'écriture d'ouverture sur le solde initial déclaré.

	Rejouable : une écriture déjà correcte est laissée intacte, une écriture
	orpheline est supprimée et un écart est corrigé en la recréant.
	"""
	status = opening_entry_status(account)
	if status == 'unchanged':
		return status

	numero = opening_entry_numero(account)

	with transaction.atomic():
		JournalEntry.objects.filter(numeroEcriture=numero, owner=account.owner).delete()

		if account.soldeInitial == 0:
			return status

		backing_account, _ = Account.objects.get_or_create(
			owner=account.owner,
			numero=BACKING_ACCOUNT_NUMBER,
			defaults={
				'intitule': 'Bilan initial',
				'classe': 1,
				'type': 'Passif',
				'nature': 'crediteur',
				'soldeInitial': 0,
				'owner': account.owner,
			},
		)

		opening_entry = JournalEntry.objects.create(
			date=date(date.today().year, 1, 1),
			numeroEcriture=numero,
			libelle=f'Solde initial - {account.intitule}',
			reference=account.numero,
			nature='Ouverture',
			owner=account.owner,
		)

		account_side, bilan_side = _amounts(account.soldeInitial)
		TransactionLine.objects.bulk_create([
			TransactionLine(
				journal_entry=opening_entry,
				account=account,
				accountNumber=account.numero,
				accountName=account.intitule,
				debit=account_side[0],
				credit=account_side[1],
			),
			TransactionLine(
				journal_entry=opening_entry,
				account=backing_account,
				accountNumber=backing_account.numero,
				accountName=backing_account.intitule,
				debit=bilan_side[0],
				credit=bilan_side[1],
			),
		])

	return status
