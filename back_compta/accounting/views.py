from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status
from django.shortcuts import get_object_or_404
from django.db import transaction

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
# =========================
@api_view(['GET', 'POST', 'PUT'])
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

        serializer = AccountSoldeSerializer(account, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(AccountSerializer(account).data)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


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
<<<<<<< HEAD
        # Données directement passées au serializer (l'owner est géré dans le serializer via le context)
        serializer = JournalEntrySerializer(data=request.data, context={'request': request})

        if serializer.is_valid():
            serializer.save()
=======
        data = parse_data(request.data)
        serializer = JournalEntrySerializer(data=data, context={'request': request})

        if serializer.is_valid():
            serializer.save(owner=None)
>>>>>>> autre/main
            return Response(serializer.data, status=status.HTTP_201_CREATED)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    elif request.method == 'PUT':
        if not pk:
            return Response({"detail": "PK required"}, status=status.HTTP_400_BAD_REQUEST)

        entry = get_object_or_404(JournalEntry, pk=pk)

<<<<<<< HEAD
        # Données directement passées au serializer
        serializer = JournalEntrySerializer(entry, data=request.data, context={'request': request})
=======
        data = parse_data(request.data)
        serializer = JournalEntrySerializer(entry, data=data, context={'request': request})
>>>>>>> autre/main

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
def import_pcg(request, pk):

    owner = get_object_or_404(User, pk=pk)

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
                owner=owner,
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

    return Response({"created": len(to_create)})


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