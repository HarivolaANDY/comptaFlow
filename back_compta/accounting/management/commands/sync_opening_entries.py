from collections import Counter

from django.core.management.base import BaseCommand

from ...models import Account
from ...services.openingEntryServices import opening_entry_status, sync_opening_entry

LABELS = {
	'created': 'créée',
	'updated': 'corrigée',
	'deleted': 'supprimée',
	'unchanged': 'inchangée',
}


class Command(BaseCommand):
	help = (
		"Aligne les écritures d'ouverture (INITIAL-<id>) sur le solde initial de "
		"chaque compte : création, correction ou suppression des écritures orphelines."
	)

	def add_arguments(self, parser):
		parser.add_argument(
			'--dry-run',
			action='store_true',
			help="Affiche les corrections sans les appliquer.",
		)

	def handle(self, *args, **options):
		dry_run = options['dry_run']
		counts = Counter()

		# Matérialiser la liste : la synchronisation peut créer le compte 1061.
		for account in list(Account.objects.order_by('numero')):
			status = opening_entry_status(account)
			counts[status] += 1
			if status == 'unchanged':
				continue

			if not dry_run:
				sync_opening_entry(account)

			self.stdout.write(f"{account.numero:>8}  {LABELS[status]:<10} {account.intitule}")

		prefix = 'Simulation — ' if dry_run else ''
		self.stdout.write(
			f"{prefix}créées : {counts['created']}, corrigées : {counts['updated']}, "
			f"supprimées : {counts['deleted']}, inchangées : {counts['unchanged']}."
		)
