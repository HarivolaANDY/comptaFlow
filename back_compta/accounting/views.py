from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status
from django.shortcuts import get_object_or_404
from django.db import transaction
from django.utils import timezone
from collections import defaultdict
import re
import pdfplumber

from users.models import User

from .permissions import IsAdminComptableOrReadCreateOnly
from .utils import parse_data
from .utils_excel import read_excel_file
from .models import Account, JournalEntry, TransactionLine
from .services.openingEntryServices import sync_opening_entry
from .serializers import (
    AccountSerializer,
    JournalEntrySerializer,
    AccountSoldeSerializer,
    ExcelImportSerializer,
    BulkImportSerializer
)


# Règles communes aux vues comptables : lecture et création pour tout
# utilisateur authentifié, modification et suppression réservées à
# « admin-comptable » (voir accounting/permissions.py).
AUTHENTICATED_ROLES = [IsAdminComptableOrReadCreateOnly]


# =========================
# ACCOUNTS (authentifié, périmètre owner)
# =========================
@api_view(['GET', 'POST', 'PUT', 'DELETE'])
@permission_classes(AUTHENTICATED_ROLES)
def account_list(request, pk=None):
    """Comptes du seul utilisateur connecté.

    Le filtre par `owner` borne aussi les accès par identifiant : le compte d'un
    autre utilisateur répond 404 et non 403, pour ne pas révéler son existence.
    """

    if request.method == 'GET':
        accounts = Account.objects.filter(owner=request.user)
        serializer = AccountSerializer(accounts, many=True)
        return Response(serializer.data)

    elif request.method == 'POST':
        data = request.data
        many = isinstance(data, list)

        serializer = AccountSerializer(data=data, many=many)
        if serializer.is_valid():
            accounts = serializer.save(owner=request.user)

            # Aligner les écritures d'ouverture sur les soldes initiaux déclarés
            for account in (accounts if many else [accounts]):
                sync_opening_entry(account)

            return Response(serializer.data, status=status.HTTP_201_CREATED)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    elif request.method == 'PUT':
        if not pk:
            return Response({"detail": "PK required"}, status=status.HTTP_400_BAD_REQUEST)

        account = get_object_or_404(Account, pk=pk, owner=request.user)

        serializer = AccountSerializer(account, data=request.data, partial=True)
        if serializer.is_valid():
            account = serializer.save()
            sync_opening_entry(account)
            return Response(AccountSerializer(account).data)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    elif request.method == 'DELETE':
        if not pk:
            return Response({"detail": "PK required"}, status=status.HTTP_400_BAD_REQUEST)

        account = get_object_or_404(Account, pk=pk, owner=request.user)
        account.delete()
        return Response({"detail": "deleted"}, status=status.HTTP_204_NO_CONTENT)


# =========================
# ENTRIES (authentifié, périmètre owner)
# =========================
@api_view(['GET', 'POST', 'PUT', 'DELETE'])
@permission_classes(AUTHENTICATED_ROLES)
def entry_list(request, pk=None):
    """Écritures du seul utilisateur connecté (création : l'owner vient du jeton)."""

    if request.method == 'GET':
        entries = JournalEntry.objects.filter(owner=request.user).prefetch_related('lines')
        serializer = JournalEntrySerializer(entries, many=True)
        return Response(serializer.data)

    elif request.method == 'POST':
        serializer = JournalEntrySerializer(data=request.data, context={'request': request})

        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    elif request.method == 'PUT':
        if not pk:
            return Response({"detail": "PK required"}, status=status.HTTP_400_BAD_REQUEST)

        entry = get_object_or_404(JournalEntry, pk=pk, owner=request.user)

        serializer = JournalEntrySerializer(entry, data=request.data, context={'request': request})

        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    elif request.method == 'DELETE':
        if not pk:
            return Response({"detail": "PK required"}, status=status.HTTP_400_BAD_REQUEST)

        entry = get_object_or_404(JournalEntry, pk=pk, owner=request.user)
        entry.delete()

        return Response({"detail": "deleted"})


# =========================
# IMPORT PCG
# =========================
@api_view(['POST'])
@permission_classes(AUTHENTICATED_ROLES)
def import_pcg(request):

    # --- Branche PDF ---
    pdf_file = request.FILES.get('file')
    if pdf_file and pdf_file.name.lower().endswith('.pdf'):
        try:
            accounts_data = _parse_pcg_pdf(pdf_file)
        except Exception as e:
            return Response({'detail': f'Erreur parsing PDF : {e}'}, status=400)

        to_create = [
            Account(
                owner=request.user,
                numero=item['numero'],
                intitule=item['intitule'],
                classe=item['classe'],
                type=item['type'],
                nature=None,
                soldeInitial=0,
            )
            for item in accounts_data
        ]

        with transaction.atomic():
            Account.objects.bulk_create(to_create)

        return Response({'created': len(to_create)})

    # --- Branche JSON ---
    data = request.data
    if not data:
        return Response({'detail': 'No data provided'}, status=400)
    if isinstance(data, dict):
        data = data.get('items') or data.get('pcg') or [data]
    if not isinstance(data, list):
        return Response({'detail': 'Expected list'}, status=400)

    created = 0
    with transaction.atomic():
        for item in data:
            numero = item.get('numero')
            if not numero:
                continue
            account = Account.objects.create(
                owner=request.user,
                numero=numero,
                intitule=item.get('intitule', ''),
                classe=item.get('classe') or 0,
                type=item.get('type', ''),
                nature=item.get('nature'),
                soldeInitial=item.get('soldeInitial') or 0,
            )
            sync_opening_entry(account)
            created += 1

    return Response({'created': created})


def _parse_pcg_pdf(file_obj) -> list[dict]:
    TYPE_MAP = {
        '1': 'Passif',
        '2': 'Actif',
        '3': 'Actif',
        '4': 'Actif/Passif',
        '5': 'Actif',
        '6': 'Charge',
        '7': 'Produit',
    }

    accounts = []
    seen = set()

    with pdfplumber.open(file_obj) as pdf:
        full_text = "\n".join(page.extract_text() or "" for page in pdf.pages)

    for line in full_text.split('\n'):
        line = line.strip()
        if not line:
            continue

        # Compte à 2 chiffres
        m = re.match(r'^(\d{2})\s+(.+)$', line)
        if m:
            code, label = m.group(1), m.group(2).strip()
            if code not in seen and 'Plan Comptable' not in label and 'Organisation' not in label:
                seen.add(code)
                accounts.append({
                    'numero': code,
                    'intitule': label,
                    'classe': int(code[0]),
                    'type': TYPE_MAP.get(code[0], 'Autre'),
                })
            continue

        # Compte à 3 chiffres
        m = re.match(r'^(\d{3})\s+(.+)$', line)
        if m:
            code, label = m.group(1), m.group(2).strip()
            if code not in seen and 'Plan Comptable' not in label and 'Organisation' not in label:
                seen.add(code)
                accounts.append({
                    'numero': code,
                    'intitule': label,
                    'classe': int(code[0]),
                    'type': TYPE_MAP.get(code[0], 'Autre'),
                })

    if not accounts:
        raise ValueError("Aucun compte trouvé dans le PDF.")
    return accounts


# =========================
# IMPORT EXCEL
# =========================
@api_view(['POST'])
@permission_classes(AUTHENTICATED_ROLES)
def import_entries_excel(request):

    upload = request.FILES.get('file')
    if not upload:
        return Response({'detail': 'file required'}, status=400)

    rows = read_excel_file(upload)

    serializer = ExcelImportSerializer(
        data={'lines': rows},
        context={'request': request}
    )

    if serializer.is_valid():
        result = serializer.save()
        created = result.get('created_entries')
        warnings = result.get('warnings', [])

        response_data = {'created': created}
        if warnings:
            response_data['warnings'] = warnings

        # 207 Multi-Status si import partiel, 201 si tout OK, 400 si rien créé
        if not created:
            return Response(response_data, status=status.HTTP_400_BAD_REQUEST)
        return Response(
            response_data,
            status=status.HTTP_207_MULTI_STATUS if warnings else status.HTTP_201_CREATED,
        )

    return Response(serializer.errors, status=400)


# =========================
# HELPER PARSING FUNCTIONS
# =========================
def safe_float(val):
    if val is None:
        return 0.0
    val_str = str(val).strip()
    if not val_str:
        return 0.0
    try:
        # replace French comma separator and space/non-breaking space thousands separator
        clean_val = val_str.replace(',', '.').replace(' ', '').replace('\xa0', '')
        return float(clean_val)
    except ValueError:
        return 0.0

def parse_date_robust(date_str):
    if not date_str:
        raise ValueError("Date vide")
    clean_date = str(date_str).strip().replace('\ufeff', '')
    # try multiple common date formats
    for fmt in ('%d/%m/%Y', '%d-%m-%Y', '%Y-%m-%d', '%d/%m/%y', '%d-%m-%y'):
        try:
            return timezone.datetime.strptime(clean_date, fmt).date()
        except ValueError:
            continue
    raise ValueError(f"Format de date non reconnu : {date_str}")


# =========================
# IMPORT JSON ÉCRITURES (UTILISÉ AUSSI POUR LE CSV PARSÉ EN FRONTEND)
# =========================
@api_view(['POST'])
@permission_classes(AUTHENTICATED_ROLES)
def import_entries_json(request):
    """
    Importe des écritures depuis un JSON à plat (une ligne par compte).
    Groupe par (date, reference, numero_ecriture, libelle) et valide l'équilibre débit/crédit
    de chaque écriture avant insertion.
    """
    data = request.data
    if not isinstance(data, list):
        return Response({'detail': 'Le corps de la requête doit être un tableau JSON.'}, status=400)

    if len(data) == 0:
        return Response({'detail': 'Le tableau est vide.'}, status=400)

    # --- Grouper les lignes par (date, reference, numero_ecriture, libelle) ---
    groups = defaultdict(list)
    for i, row in enumerate(data):
        num_ecriture = row.get('numero_ecriture') or row.get('numeroEcriture') or row.get('reference', '')
        key = (
            row.get('date', ''),
            row.get('reference', ''),
            num_ecriture,
            row.get('libelle', ''),
        )
        groups[key].append((i, row))

    errors = []
    created_entries = []

    with transaction.atomic():
        for (entry_date, reference, numero_ecriture, libelle), indexed_lines in groups.items():
            lines = [row for _, row in indexed_lines]

            # --- Validation de l'équilibre débit/crédit ---
            total_debit  = sum(safe_float(l.get('debit')) for l in lines)
            total_credit = sum(safe_float(l.get('credit')) for l in lines)

            if abs(total_debit - total_credit) > 0.01:
                errors.append(
                    f"Écriture '{numero_ecriture} – {libelle}' ({entry_date}) "
                    f"non équilibrée : débit={total_debit:.2f}, crédit={total_credit:.2f}. "
                    f"Ignorée."
                )
                continue

            # --- Parser la date de façon robuste ---
            try:
                parsed_date = parse_date_robust(entry_date)
            except ValueError as val_err:
                errors.append(
                    f"Date invalide '{entry_date}' pour l'écriture '{numero_ecriture} – {libelle}'. "
                    f"Détail : {val_err}. Ignorée."
                )
                continue

            # --- Vérifier que tous les comptes existent AVANT de créer quoi que ce soit ---
            missing_accounts = []
            resolved_accounts = {}
            for line in lines:
                account_number = str(line.get('compte', '')).strip()
                account = Account.objects.filter(numero=account_number, owner=request.user).first()
                if account is None:
                    missing_accounts.append(account_number)
                else:
                    resolved_accounts[account_number] = account

            if missing_accounts:
                uniques = ', '.join(sorted(set(missing_accounts)))
                errors.append(
                    f"Écriture '{numero_ecriture} – {libelle}' ({entry_date}) ignorée : "
                    f"compte(s) introuvable(s) : {uniques}."
                )
                continue

            # --- Créer l'écriture (on sait maintenant que tous les comptes existent) ---
            entry = JournalEntry.objects.create(
                date=parsed_date,
                numeroEcriture=numero_ecriture,
                libelle=libelle,
                reference=reference,
                nature=lines[0].get('nature') or 'Import',
                owner=request.user,
            )

            # --- Créer les lignes de transaction ---
            for line in lines:
                account_number = str(line.get('compte', '')).strip()
                account_name   = line.get('nom_compte', '').strip()
                debit          = safe_float(line.get('debit'))
                credit         = safe_float(line.get('credit'))
                account        = resolved_accounts[account_number]

                TransactionLine.objects.create(
                    journal_entry=entry,
                    account=account,
                    accountNumber=account_number,
                    accountName=account_name if account_name else account.intitule,
                    debit=debit,
                    credit=credit,
                )

            created_entries.append(entry)

    # --- Réponse ---
    response_data = {
        'created': len(created_entries),
        'entries': JournalEntrySerializer(created_entries, many=True).data,
    }
    if errors:
        response_data['warnings'] = errors

    # 207 Multi-Status si import partiel, 201 si tout OK, 400 si rien créé
    if created_entries and errors:
        response_status = status.HTTP_207_MULTI_STATUS
    elif created_entries:
        response_status = status.HTTP_201_CREATED
    else:
        response_status = status.HTTP_400_BAD_REQUEST

    return Response(response_data, status=response_status)


# =========================
# BULK IMPORT
# =========================
@api_view(['POST'])
@permission_classes(AUTHENTICATED_ROLES)
def import_entries_bulk(request):

    serializer = BulkImportSerializer(
        data=request.data,
        context={'request': request}
    )

    if serializer.is_valid():
        result = serializer.save()

        return Response({
            "created": result.get("created_count", 0),
            "entries": JournalEntrySerializer(result.get("entries", []), many=True).data
        }, status=status.HTTP_201_CREATED)

    return Response(serializer.errors, status=400)