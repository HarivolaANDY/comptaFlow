from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status
from django.shortcuts import get_object_or_404
from django.db import transaction
import re
import pdfplumber

from users.models import User

from .utils import parse_data
from .utils_excel import read_excel_file
from .models import Account, JournalEntry
from .serializers import (
    AccountSerializer,
    JournalEntrySerializer,
    AccountSoldeSerializer,
    ExcelImportSerializer,
    BulkImportSerializer
)

# =========================
# ACCOUNTS (ALLOW ANY)
@api_view(['GET', 'POST', 'PUT', 'DELETE'])
def account_list(request, pk=None):

    if request.method == 'GET':
        accounts = Account.objects.all()
        serializer = AccountSerializer(accounts, many=True)
        return Response(serializer.data)

    elif request.method == 'POST':
        data = request.data
        many = isinstance(data, list)

        serializer = AccountSerializer(data=data, many=many)
        if serializer.is_valid():
            serializer.save(owner=None)  # pas d'user en mode debug
            return Response(serializer.data, status=status.HTTP_201_CREATED)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    elif request.method == 'PUT':
        if not pk:
            return Response({"detail": "PK required"}, status=status.HTTP_400_BAD_REQUEST)

        account = get_object_or_404(Account, pk=pk)

        serializer = AccountSerializer(account, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(AccountSerializer(account).data)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    elif request.method == 'DELETE':
        if pk:
            account = get_object_or_404(Account, pk=pk)
            account.delete()
            return Response({"detail": "deleted"})
        
        delete_all = request.data.get('all')
        ids = request.data.get('ids')

        if delete_all:
            Account.objects.all().delete()
            return Response({"detail": "all deleted"})
        elif ids:
            Account.objects.filter(id__in=ids).delete()
            return Response({"detail": f"{len(ids)} deleted"})

        return Response({"detail": "PK, ids or all required"}, status=status.HTTP_400_BAD_REQUEST)

# =========================
# ENTRIES (ALLOW ANY)
# =========================
@api_view(['GET', 'POST', 'PUT', 'DELETE'])
def entry_list(request, pk=None):

    if request.method == 'GET':
        entries = JournalEntry.objects.all().prefetch_related('lines')
        serializer = JournalEntrySerializer(entries, many=True)
        return Response(serializer.data)

    elif request.method == 'POST':
        # Données directement passées au serializer (l'owner est géré dans le serializer via le context)
        serializer = JournalEntrySerializer(data=request.data, context={'request': request})

        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    elif request.method == 'PUT':
        if not pk:
            return Response({"detail": "PK required"}, status=status.HTTP_400_BAD_REQUEST)

        entry = get_object_or_404(JournalEntry, pk=pk)

        # Données directement passées au serializer
        serializer = JournalEntrySerializer(entry, data=request.data, context={'request': request})

        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    elif request.method == 'DELETE':
        if not pk:
            return Response({"detail": "PK required"}, status=status.HTTP_400_BAD_REQUEST)

        entry = get_object_or_404(JournalEntry, pk=pk)
        entry.delete()

        return Response({"detail": "deleted"})


# =========================
# IMPORT PCG
# =========================
@api_view(['POST'])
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
                owner=None,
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

    to_create = []
    for item in data:
        numero = item.get('numero')
        if not numero:
            continue
        to_create.append(
            Account(
                owner=None,
                numero=numero,
                intitule=item.get('intitule', ''),
                classe=item.get('classe') or 0,
                type=item.get('type', ''),
                nature=item.get('nature'),
                soldeInitial=item.get('soldeInitial') or 0,
            )
        )

    with transaction.atomic():
        Account.objects.bulk_create(to_create)

    return Response({'created': len(to_create)})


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
        return Response({'created': result.get('created_entries')})

    return Response(serializer.errors, status=400)


# =========================
# BULK IMPORT
# =========================
@api_view(['POST'])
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
        })

    return Response(serializer.errors, status=400)