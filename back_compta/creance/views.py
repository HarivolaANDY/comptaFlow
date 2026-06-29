from datetime import date
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db.models import Sum
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema

from .models import (
    Partenaire, DocumentFinancier, Facture, PosteOuvert, Paiement,
    AffectationPaiement, Relance, Litige,
    EvaluationProvision, EcritureProvision, PassationPerte,
    HistoriquePosteOuvert, HistoriqueSoldePartenaire,
)
from .serializers import (
    PartenaireSerializer, PartenaireCreateInputSerializer,
    DocumentFinancierSerializer, PosteOuvertSerializer,
    PosteOuvertDetailSerializer, PaiementSerializer,
    AffectationPaiementSerializer, LitigeSerializer, RelanceSerializer,
    EvaluationProvisionSerializer, EcritureProvisionSerializer,
    PassationPerteSerializer, HistoriquePosteOuvertSerializer,
    HistoriqueSoldePartenaireSerializer, PartenaireBalanceSerializer,
    CreateOpenItemInputSerializer, CancelOpenItemInputSerializer,
    ReopenOpenItemInputSerializer, AllocatePaymentInputSerializer,
    RemoveAllocationInputSerializer, ReversePaymentInputSerializer,
    CreateDisputeInputSerializer, ResolveDisputeInputSerializer,
    EvaluateProvisionInputSerializer, CreateProvisionEntryInputSerializer,
    WriteOffInputSerializer, ComputeAgingInputSerializer,
    GenerateRemindersInputSerializer, CreateSnapshotInputSerializer,
    CreatePartnerSnapshotInputSerializer, PaiementCreateInputSerializer,
    DocumentFinanaceInputSerializer, CreerFactureInputSerializer,
    FactureSerializer, FactureCreeeSerializer,
)
from .filters import (
    PartenaireFilter, DocumentFinancierFilter, PosteOuvertFilter,
    PaiementFilter, LitigeFilter, RelanceFilter, EvaluationProvisionFilter,
)
from .pagination import StandardPagination
from .services.openitem_engine import OpenItemEngine
from .services.commands import (
    UpdateStatusCommand, UpdateRemainingAmountCommand,
    ComputeAgingCommand, RemoveAllocationCommand, CreateProvisionEntryCommand,
)
from .services.exception_handler import handle_engine_exception
from .services.exceptions import OpenItemException


engine = OpenItemEngine()


def _run(repo_fn):
    try:
        return repo_fn()
    except OpenItemException as exc:
        return Response(
            {'detail': str(exc)},
            status=handle_engine_exception(exc),
        )


# =============================================================================
#  PARTENAIRE
# =============================================================================

class PartenaireViewSet(viewsets.ModelViewSet):
    queryset = Partenaire.objects.select_related('compte').all()
    filterset_class = PartenaireFilter
    pagination_class = StandardPagination
    ordering_fields = ['nom', 'code', 'created_at']

    def get_serializer_class(self):
        if self.action in ('create', 'update', 'partial_update'):
            return PartenaireCreateInputSerializer
        return PartenaireSerializer

    @extend_schema(responses={200: PartenaireBalanceSerializer})
    @action(detail=True, methods=['get'])
    def balance(self, request, pk=None):
        partenaire = self.get_object()
        postes = partenaire.postes_ouverts.exclude(statut='ANNULE')
        total_creances = postes.filter(
            type__in=['CREANCE', 'AVOIR', 'ACOMPTE', 'AJUSTEMENT'],
        ).aggregate(total=Sum('montant_restant'))['total'] or 0
        total_dettes = postes.filter(
            type='DETTE',
        ).aggregate(total=Sum('montant_restant'))['total'] or 0
        serializer = PartenaireBalanceSerializer(data={
            'partenaire_id': partenaire.id,
            'partenaire_nom': partenaire.nom,
            'total_creances': total_creances,
            'total_dettes': total_dettes,
            'solde_net': total_creances - total_dettes,
        })
        serializer.is_valid(raise_exception=True)
        return Response(serializer.data)

    @extend_schema(responses={200: PosteOuvertSerializer(many=True)})
    @action(detail=True, methods=['get'])
    def open_items(self, request, pk=None):
        partenaire = self.get_object()
        postes = partenaire.postes_ouverts.select_related(
            'partenaire', 'document_source'
        ).all()
        from rest_framework.pagination import PageNumberPagination
        paginator = PageNumberPagination()
        paginator.page_size = 25
        page = paginator.paginate_queryset(postes, request)
        serializer = PosteOuvertSerializer(page or postes, many=True)
        return paginator.get_paginated_response(serializer.data) if page else Response(serializer.data)


# =============================================================================
#  DOCUMENT FINANCIER
# =============================================================================

class DocumentViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = DocumentFinancier.objects.select_related('partenaire').all()
    serializer_class = DocumentFinancierSerializer
    filterset_class = DocumentFinancierFilter
    pagination_class = StandardPagination
    ordering_fields = ['date_emission', 'date_echeance', 'montant_total', 'reference']


# =============================================================================
#  POSTE OUVERT (OpenItem)
# =============================================================================

class OpenItemViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = PosteOuvert.objects.select_related(
        'partenaire', 'partenaire__compte', 'document_source',
    ).prefetch_related(
        'affectations', 'litiges', 'passations_perte', 'relances',
    ).all()
    filterset_class = PosteOuvertFilter
    pagination_class = StandardPagination
    ordering_fields = ['date_emission', 'date_echeance', 'montant_restant', 'montant_original', 'created_at']

    def get_serializer_class(self):
        if self.action == 'retrieve':
            return PosteOuvertDetailSerializer
        return PosteOuvertSerializer

    @extend_schema(
        request=CreateOpenItemInputSerializer,
        responses={201: PosteOuvertSerializer},
    )
    @action(detail=False, methods=['post'])
    def create_from_document(self, request):
        serializer = CreateOpenItemInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return _run(lambda: Response(
            PosteOuvertSerializer(engine.create_open_item(serializer.to_command())).data,
            status=status.HTTP_201_CREATED,
        ))

    @extend_schema(
        request=CancelOpenItemInputSerializer,
        responses={200: PosteOuvertSerializer},
    )
    @action(detail=True, methods=['post'])
    def cancel(self, request, pk=None):
        serializer = CancelOpenItemInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        open_item = self.get_object()
        return _run(lambda: Response(
            PosteOuvertSerializer(engine.cancel_open_item(serializer.to_command(open_item.id))).data,
        ))

    @extend_schema(
        request=ReopenOpenItemInputSerializer,
        responses={200: PosteOuvertSerializer},
    )
    @action(detail=True, methods=['post'])
    def reopen(self, request, pk=None):
        serializer = ReopenOpenItemInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        open_item = self.get_object()
        return _run(lambda: Response(
            PosteOuvertSerializer(engine.reopen_open_item(serializer.to_command(open_item.id))).data,
        ))

    @extend_schema(
        request=AllocatePaymentInputSerializer,
        responses={201: AffectationPaiementSerializer},
    )
    @action(detail=True, methods=['post'])
    def allocate(self, request, pk=None):
        serializer = AllocatePaymentInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        open_item = self.get_object()
        return _run(lambda: Response(
            AffectationPaiementSerializer(
                engine.allocate_payment(serializer.to_command(open_item.id))
            ).data,
            status=status.HTTP_201_CREATED,
        ))

    @action(detail=True, methods=['get'])
    def aging(self, request, pk=None):
        open_item = self.get_object()
        ref_date = request.query_params.get('date', date.today().isoformat())
        try:
            parsed_date = date.fromisoformat(ref_date)
        except ValueError:
            return Response({'detail': 'Format de date invalide. Utiliser YYYY-MM-DD.'}, status=400)
        command = ComputeAgingCommand(open_item_id=open_item.id, reference_date=parsed_date)
        result = engine.compute_aging(command)
        return Response(result)

    @action(detail=True, methods=['post'])
    def update_status(self, request, pk=None):
        open_item = self.get_object()
        return _run(lambda: Response(
            {'statut': engine.update_status(UpdateStatusCommand(open_item_id=open_item.id))},
        ))

    @extend_schema(
        request=CreateDisputeInputSerializer,
        responses={201: LitigeSerializer},
    )
    @action(detail=True, methods=['post'])
    def dispute(self, request, pk=None):
        serializer = CreateDisputeInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        open_item = self.get_object()
        return _run(lambda: Response(
            LitigeSerializer(engine.create_dispute(serializer.to_command(open_item.id))).data,
            status=status.HTTP_201_CREATED,
        ))

    @extend_schema(
        request=EvaluateProvisionInputSerializer,
        responses={201: EvaluationProvisionSerializer},
    )
    @action(detail=True, methods=['post'])
    def evaluate_provision(self, request, pk=None):
        serializer = EvaluateProvisionInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        open_item = self.get_object()
        return _run(lambda: Response(
            EvaluationProvisionSerializer(
                engine.evaluate_provision(serializer.to_command(open_item.id))
            ).data,
            status=status.HTTP_201_CREATED,
        ))

    @extend_schema(
        request=WriteOffInputSerializer,
        responses={201: PassationPerteSerializer},
    )
    @action(detail=True, methods=['post'])
    def write_off(self, request, pk=None):
        serializer = WriteOffInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        open_item = self.get_object()
        return _run(lambda: Response(
            PassationPerteSerializer(engine.write_off(serializer.to_command(open_item.id))).data,
            status=status.HTTP_201_CREATED,
        ))

    @extend_schema(
        request=CreateSnapshotInputSerializer,
        responses={201: HistoriquePosteOuvertSerializer},
    )
    @action(detail=True, methods=['post'])
    def snapshot(self, request, pk=None):
        serializer = CreateSnapshotInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        open_item = self.get_object()
        return _run(lambda: Response(
            HistoriquePosteOuvertSerializer(
                engine.create_snapshot(serializer.to_command(open_item.id))
            ).data,
            status=status.HTTP_201_CREATED,
        ))


# =============================================================================
#  PAIEMENT
# =============================================================================

class PaiementViewSet(viewsets.ModelViewSet):
    queryset = Paiement.objects.select_related('partenaire').prefetch_related('affectations').all()
    serializer_class = PaiementSerializer
    filterset_class = PaiementFilter
    pagination_class = StandardPagination
    ordering_fields = ['date_paiement', 'montant', 'created_at']

    def get_serializer_class(self):
        if self.action == 'create':
            return PaiementCreateInputSerializer
        return PaiementSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        paiement = serializer.save()
        output = PaiementSerializer(paiement)
        return Response(output.data, status=status.HTTP_201_CREATED)

    @extend_schema(
        request=ReversePaymentInputSerializer,
        responses={200: PaiementSerializer},
    )
    @action(detail=True, methods=['post'])
    def reverse(self, request, pk=None):
        serializer = ReversePaymentInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        paiement = self.get_object()
        return _run(lambda: Response(
            PaiementSerializer(engine.reverse_payment(serializer.to_command(paiement.id))).data,
        ))


# =============================================================================
#  ALLOCATION
# =============================================================================

class AllocationViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = AffectationPaiement.objects.select_related(
        'paiement', 'poste_ouvert'
    ).all()
    serializer_class = AffectationPaiementSerializer
    pagination_class = StandardPagination
    ordering_fields = ['created_at', 'montant_affecte']

    @extend_schema(
        request=None,
        responses={200: AffectationPaiementSerializer},
    )
    @action(detail=True, methods=['post'])
    def remove(self, request, pk=None):
        allocation = self.get_object()
        return _run(lambda: Response(
            AffectationPaiementSerializer(
                engine.remove_allocation(RemoveAllocationCommand(allocation_id=allocation.id))
            ).data,
        ))


# =============================================================================
#  LITIGE
# =============================================================================

class LitigeViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Litige.objects.all()
    serializer_class = LitigeSerializer
    filterset_class = LitigeFilter
    pagination_class = StandardPagination

    @extend_schema(
        request=ResolveDisputeInputSerializer,
        responses={200: LitigeSerializer},
    )
    @action(detail=True, methods=['post'])
    def resolve(self, request, pk=None):
        serializer = ResolveDisputeInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        dispute = self.get_object()
        return _run(lambda: Response(
            LitigeSerializer(engine.resolve_dispute(serializer.to_command(dispute.id))).data,
        ))


# =============================================================================
#  RELANCE
# =============================================================================

class RelanceViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Relance.objects.all()
    serializer_class = RelanceSerializer
    filterset_class = RelanceFilter
    pagination_class = StandardPagination

    @extend_schema(
        request=GenerateRemindersInputSerializer,
        responses={201: RelanceSerializer(many=True)},
    )
    @action(detail=False, methods=['post'])
    def generate(self, request):
        serializer = GenerateRemindersInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return _run(lambda: Response(
            RelanceSerializer(engine.generate_reminders(serializer.to_command()), many=True).data,
            status=status.HTTP_201_CREATED,
        ))


# =============================================================================
#  PROVISION
# =============================================================================

class ProvisionEvaluationViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = EvaluationProvision.objects.all()
    serializer_class = EvaluationProvisionSerializer
    filterset_class = EvaluationProvisionFilter
    pagination_class = StandardPagination

    @extend_schema(
        request=None,
        responses={201: EcritureProvisionSerializer},
    )
    @action(detail=True, methods=['post'])
    def create_entry(self, request, pk=None):
        evaluation = self.get_object()
        return _run(lambda: Response(
            EcritureProvisionSerializer(
                engine.create_provision_entry(CreateProvisionEntryCommand(evaluation_id=evaluation.id))
            ).data,
            status=status.HTTP_201_CREATED,
        ))


class ProvisionEntryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = EcritureProvision.objects.select_related('ecriture_journal').all()
    serializer_class = EcritureProvisionSerializer
    pagination_class = StandardPagination


# =============================================================================
#  PASSATION PERTE (WriteOff)
# =============================================================================

class WriteOffViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = PassationPerte.objects.select_related('ecriture_journal').all()
    serializer_class = PassationPerteSerializer
    pagination_class = StandardPagination


# =============================================================================
#  SNAPSHOT
# =============================================================================

class SnapshotViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = HistoriquePosteOuvert.objects.all()
    serializer_class = HistoriquePosteOuvertSerializer
    pagination_class = StandardPagination

    @extend_schema(
        request=CreatePartnerSnapshotInputSerializer,
        responses={201: HistoriqueSoldePartenaireSerializer},
    )
    @action(detail=False, methods=['post'])
    def partner(self, request):
        serializer = CreatePartnerSnapshotInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        partenaire_id = request.data.get('partenaire_id')
        if not partenaire_id:
            return Response({'detail': 'partenaire_id est requis.'}, status=400)
        partenaire = get_object_or_404(Partenaire, id=partenaire_id)
        return _run(lambda: Response(
            HistoriqueSoldePartenaireSerializer(
                engine.create_partner_snapshot(serializer.to_command(partenaire.id))
            ).data,
            status=status.HTTP_201_CREATED,
        ))


# =============================================================================
#  FACTURE (interface de vente unique)
# =============================================================================

class FactureViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Facture.objects.select_related('partenaire').prefetch_related('lignes').all()
    serializer_class = FactureSerializer

    @extend_schema(
        request=CreerFactureInputSerializer,
        responses={201: FactureCreeeSerializer},
    )
    @action(detail=False, methods=['post'])
    def creer(self, request):
        serializer = CreerFactureInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        facture, poste = engine.create_invoice_with_open_item(serializer.to_command())
        return Response(
            FactureCreeeSerializer({'facture': facture, 'poste_ouvert': poste}).data,
            status=status.HTTP_201_CREATED,
        )
