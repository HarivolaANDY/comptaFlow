from datetime import date
from decimal import Decimal
from rest_framework import serializers
from accounting.models import Account, JournalEntry
from .models import (
    Partenaire, DocumentFinancier, Facture, LigneFacture,
    PosteOuvert, Paiement, AffectationPaiement, Relance, Litige,
    EvaluationProvision, EcritureProvision, PassationPerte,
    HistoriquePosteOuvert, HistoriqueSoldePartenaire,
)
from .services.commands import (
    CreateOpenItemCommand, CancelOpenItemCommand, ReopenOpenItemCommand,
    AllocatePaymentCommand, RemoveAllocationCommand, ReversePaymentCommand,
    CreateDisputeCommand, ResolveDisputeCommand, EvaluateProvisionCommand,
    CreateProvisionEntryCommand, WriteOffCommand, ComputeAgingCommand,
    GenerateRemindersCommand, CreateSnapshotCommand, CreatePartnerSnapshotCommand,
    CreateInvoiceWithOpenItemCommand, LigneFactureInput,
)


# =============================================================================
#  LECTURE SERIALIZERS (pour les réponses API)
# =============================================================================

class AccountSimpleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Account
        fields = ['id', 'numero', 'intitule', 'classe', 'type', 'nature']
        read_only_fields = fields


class JournalEntrySimpleSerializer(serializers.ModelSerializer):
    class Meta:
        model = JournalEntry
        fields = ['id', 'date', 'libelle', 'reference', 'numeroEcriture', 'nature', 'statut']
        read_only_fields = fields


class LigneFactureSerializer(serializers.ModelSerializer):
    class Meta:
        model = LigneFacture
        fields = ['id', 'numero_ligne', 'description', 'quantite', 'prix_unitaire', 'taux_taxe', 'total_ligne', 'created_at']


class PartenaireSerializer(serializers.ModelSerializer):
    compte_details = AccountSimpleSerializer(source='compte', read_only=True)

    class Meta:
        model = Partenaire
        fields = [
            'id', 'compte', 'compte_details', 'code', 'nom',
            'type_partenaire', 'email', 'telephone', 'adresse',
            'identifiant_fiscal', 'est_actif', 'created_at', 'updated_at',
        ]


class PartenaireCreateInputSerializer(serializers.ModelSerializer):
    compte_id = serializers.IntegerField(required=False, write_only=True)
    compte_numero = serializers.CharField(max_length=20, required=False, write_only=True)
    compte_intitule = serializers.CharField(max_length=100, required=False, write_only=True, allow_blank=True)

    class Meta:
        model = Partenaire
        fields = [
            'compte_id', 'compte_numero', 'compte_intitule',
            'code', 'nom', 'type_partenaire', 'email', 'telephone',
            'adresse', 'identifiant_fiscal', 'est_actif',
        ]
        extra_kwargs = {
            'est_actif': {'default': True},
        }

    def validate(self, data):
        compte_id = data.pop('compte_id', None)
        compte_numero = data.pop('compte_numero', None)
        compte_intitule = data.pop('compte_intitule', None)

        if not compte_id and not compte_numero and not self.instance:
            raise serializers.ValidationError(
                "Fournissez 'compte_id' ou 'compte_numero' pour créer le partenaire."
            )

        if compte_id and compte_numero:
            raise serializers.ValidationError(
                "Fournissez 'compte_id' ou 'compte_numero', pas les deux."
            )

        if compte_id:
            try:
                compte = Account.objects.get(id=compte_id)
            except Account.DoesNotExist:
                raise serializers.ValidationError(
                    f"Le compte avec l'id {compte_id} n'existe pas."
                )
            data['compte'] = compte
        elif compte_numero:
            compte = Account.objects.filter(numero=compte_numero).first()
            if not compte:
                type_partenaire = data.get('type_partenaire', 'CLIENT')
                type_compte = 'Actif' if type_partenaire in ('CLIENT', 'LES_DEUX') else 'Passif'
                compte = Account.objects.create(
                    numero=compte_numero,
                    intitule=compte_intitule or f"Compte {compte_numero}",
                    classe=4,
                    type=type_compte,
                    est_actif=True,
                )
            data['compte'] = compte

        return data

    def to_representation(self, instance):
        return PartenaireSerializer(instance).data


class DocumentFinancierSerializer(serializers.ModelSerializer):
    class Meta:
        model = DocumentFinancier
        fields = [
            'id', 'partenaire', 'type_document', 'reference',
            'date_emission', 'date_echeance', 'montant_total', 'statut',
            'created_at', 'updated_at',
        ]


class FactureSerializer(serializers.ModelSerializer):
    partenaire_nom = serializers.ReadOnlyField(source='partenaire.nom')
    lignes = LigneFactureSerializer(many=True, read_only=True)

    class Meta:
        model = Facture
        fields = [
            'id', 'partenaire', 'partenaire_nom', 'type_document', 'reference',
            'date_emission', 'date_echeance', 'montant_total', 'statut',
            'montant_ht', 'montant_taxe', 'devise', 'notes', 'lignes',
            'created_at', 'updated_at',
        ]


class PosteOuvertSerializer(serializers.ModelSerializer):
    partenaire_nom = serializers.ReadOnlyField(source='partenaire.nom')
    document_reference = serializers.ReadOnlyField(source='document_source.reference')
    aging_bucket = serializers.SerializerMethodField()
    is_overdue = serializers.SerializerMethodField()

    class Meta:
        model = PosteOuvert
        fields = [
            'id', 'partenaire', 'partenaire_nom', 'document_source', 'document_reference',
            'type', 'montant_original', 'montant_restant', 'date_emission',
            'date_echeance', 'statut', 'aging_bucket', 'is_overdue',
            'created_at', 'updated_at',
        ]

    def get_aging_bucket(self, obj):
        if not obj.date_echeance:
            return '0'
        from .services.aging_service import AgingService
        days = max(0, (date.today() - obj.date_echeance).days)
        return AgingService.get_bucket(days)

    def get_is_overdue(self, obj):
        if not obj.date_echeance:
            return False
        return obj.date_echeance < date.today() and obj.statut in ('OUVERT', 'PARTIEL')


class PosteOuvertDetailSerializer(PosteOuvertSerializer):
    partenaire_details = PartenaireSerializer(source='partenaire', read_only=True)
    document_details = DocumentFinancierSerializer(source='document_source', read_only=True)

    class Meta(PosteOuvertSerializer.Meta):
        fields = PosteOuvertSerializer.Meta.fields + ['partenaire_details', 'document_details']


class PaiementSerializer(serializers.ModelSerializer):
    partenaire_nom = serializers.ReadOnlyField(source='partenaire.nom')
    montant_alloue = serializers.SerializerMethodField()

    class Meta:
        model = Paiement
        fields = [
            'id', 'partenaire', 'partenaire_nom', 'reference', 'type_paiement',
            'date_paiement', 'montant', 'montant_alloue', 'statut',
            'created_at', 'updated_at',
        ]

    def get_montant_alloue(self, obj):
        from django.db.models import Sum
        total = obj.affectations.aggregate(total=Sum('montant_affecte'))['total']
        return total or Decimal('0.00')


class AffectationPaiementSerializer(serializers.ModelSerializer):
    class Meta:
        model = AffectationPaiement
        fields = ['id', 'paiement', 'poste_ouvert', 'montant_affecte', 'created_at']


class LitigeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Litige
        fields = ['id', 'poste_ouvert', 'montant_conteste', 'motif', 'statut', 'created_at']


class RelanceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Relance
        fields = ['id', 'poste_ouvert', 'niveau', 'canal', 'prevu_le', 'envoye_le', 'notes']


class EvaluationProvisionSerializer(serializers.ModelSerializer):
    class Meta:
        model = EvaluationProvision
        fields = ['id', 'poste_ouvert', 'date_evaluation', 'taux_risque', 'montant_calcule', 'notes', 'created_at']


class EcritureProvisionSerializer(serializers.ModelSerializer):
    ecriture_details = JournalEntrySimpleSerializer(source='ecriture_journal', read_only=True)

    class Meta:
        model = EcritureProvision
        fields = ['id', 'evaluation', 'ecriture_journal', 'ecriture_details', 'montant', 'created_at']


class PassationPerteSerializer(serializers.ModelSerializer):
    ecriture_details = JournalEntrySimpleSerializer(source='ecriture_journal', read_only=True)

    class Meta:
        model = PassationPerte
        fields = ['id', 'poste_ouvert', 'ecriture_journal', 'ecriture_details', 'montant', 'motif', 'date_passation', 'created_at']


class HistoriquePosteOuvertSerializer(serializers.ModelSerializer):
    class Meta:
        model = HistoriquePosteOuvert
        fields = ['id', 'poste_ouvert', 'date_snapshot', 'montant_restant', 'jours_anciennete', 'statut', 'created_at']


class HistoriqueSoldePartenaireSerializer(serializers.ModelSerializer):
    class Meta:
        model = HistoriqueSoldePartenaire
        fields = ['id', 'partenaire', 'date_snapshot', 'total_creances', 'total_dettes', 'solde_net', 'created_at']


class PartenaireBalanceSerializer(serializers.Serializer):
    partenaire_id = serializers.IntegerField()
    partenaire_nom = serializers.CharField()
    total_creances = serializers.DecimalField(max_digits=14, decimal_places=2)
    total_dettes = serializers.DecimalField(max_digits=14, decimal_places=2)
    solde_net = serializers.DecimalField(max_digits=14, decimal_places=2)


# =============================================================================
#  INPUT / COMMAND SERIALIZERS (pour les actions métier)
# =============================================================================

class CreateOpenItemInputSerializer(serializers.Serializer):
    document_id = serializers.IntegerField()

    def to_command(self):
        return CreateOpenItemCommand(document_id=self.validated_data['document_id'])


class CancelOpenItemInputSerializer(serializers.Serializer):
    reason = serializers.CharField()

    def to_command(self, open_item_id):
        return CancelOpenItemCommand(open_item_id=open_item_id, reason=self.validated_data['reason'])


class ReopenOpenItemInputSerializer(serializers.Serializer):
    def to_command(self, open_item_id):
        return ReopenOpenItemCommand(open_item_id=open_item_id)


class AllocatePaymentInputSerializer(serializers.Serializer):
    payment_id = serializers.IntegerField()
    amount = serializers.DecimalField(max_digits=14, decimal_places=2)
    allocation_date = serializers.DateField(default=date.today)
    notes = serializers.CharField(required=False, allow_blank=True)

    def to_command(self, open_item_id):
        return AllocatePaymentCommand(
            payment_id=self.validated_data['payment_id'],
            open_item_id=open_item_id,
            amount=self.validated_data['amount'],
            allocation_date=self.validated_data.get('allocation_date', date.today()),
            notes=self.validated_data.get('notes', ''),
        )


class RemoveAllocationInputSerializer(serializers.Serializer):
    def to_command(self, allocation_id):
        return RemoveAllocationCommand(allocation_id=allocation_id)


class ReversePaymentInputSerializer(serializers.Serializer):
    reason = serializers.CharField()

    def to_command(self, payment_id):
        return ReversePaymentCommand(payment_id=payment_id, reason=self.validated_data['reason'])


class CreateDisputeInputSerializer(serializers.Serializer):
    amount = serializers.DecimalField(max_digits=14, decimal_places=2)
    reason = serializers.CharField()

    def to_command(self, open_item_id):
        return CreateDisputeCommand(
            open_item_id=open_item_id,
            amount=self.validated_data['amount'],
            reason=self.validated_data['reason'],
        )


class ResolveDisputeInputSerializer(serializers.Serializer):
    resolution = serializers.CharField()

    def to_command(self, dispute_id):
        return ResolveDisputeCommand(
            dispute_id=dispute_id,
            resolution=self.validated_data['resolution'],
        )


class EvaluateProvisionInputSerializer(serializers.Serializer):
    risk_rate = serializers.DecimalField(max_digits=5, decimal_places=2)
    notes = serializers.CharField(required=False, allow_blank=True)

    def to_command(self, open_item_id):
        return EvaluateProvisionCommand(
            open_item_id=open_item_id,
            risk_rate=self.validated_data['risk_rate'],
            notes=self.validated_data.get('notes', ''),
        )


class CreateProvisionEntryInputSerializer(serializers.Serializer):
    evaluation_id = serializers.IntegerField()

    def to_command(self):
        return CreateProvisionEntryCommand(evaluation_id=self.validated_data['evaluation_id'])


class WriteOffInputSerializer(serializers.Serializer):
    reason = serializers.CharField()

    def to_command(self, open_item_id):
        return WriteOffCommand(
            open_item_id=open_item_id,
            reason=self.validated_data['reason'],
        )


class ComputeAgingInputSerializer(serializers.Serializer):
    reference_date = serializers.DateField(default=date.today)

    def to_command(self, open_item_id):
        return ComputeAgingCommand(
            open_item_id=open_item_id,
            reference_date=self.validated_data.get('reference_date', date.today()),
        )


class GenerateRemindersInputSerializer(serializers.Serializer):
    reference_date = serializers.DateField(default=date.today)

    def to_command(self):
        return GenerateRemindersCommand(
            reference_date=self.validated_data.get('reference_date', date.today()),
        )


class CreateSnapshotInputSerializer(serializers.Serializer):
    snapshot_date = serializers.DateField(default=date.today)

    def to_command(self, open_item_id):
        return CreateSnapshotCommand(
            open_item_id=open_item_id,
            snapshot_date=self.validated_data.get('snapshot_date', date.today()),
        )


class CreatePartnerSnapshotInputSerializer(serializers.Serializer):
    snapshot_date = serializers.DateField(default=date.today)

    def to_command(self, partenaire_id):
        return CreatePartnerSnapshotCommand(
            partenaire_id=partenaire_id,
            snapshot_date=self.validated_data.get('snapshot_date', date.today()),
        )


class PaiementCreateInputSerializer(serializers.ModelSerializer):
    class Meta:
        model = Paiement
        fields = ['partenaire', 'reference', 'type_paiement', 'date_paiement', 'montant', 'statut']


class DocumentFinanaceInputSerializer(serializers.ModelSerializer):
    class Meta:
        model = DocumentFinancier
        fields = ['partenaire', 'type_document', 'reference', 'date_emission', 'date_echeance', 'montant_total', 'statut']


class LigneFactureInputSerializer(serializers.Serializer):
    description = serializers.CharField(max_length=255)
    quantite = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=Decimal('0.01'))
    prix_unitaire = serializers.DecimalField(max_digits=14, decimal_places=2, min_value=Decimal('0.01'))
    taux_taxe = serializers.DecimalField(max_digits=5, decimal_places=2, default=Decimal('0.00'))


class CreerFactureInputSerializer(serializers.Serializer):
    partenaire_id = serializers.IntegerField()
    reference = serializers.CharField(max_length=50, required=False, allow_blank=True)
    date_emission = serializers.DateField()
    date_echeance = serializers.DateField()
    devise = serializers.CharField(max_length=10, default='MGA')
    notes = serializers.CharField(required=False, allow_blank=True, default='')
    lignes = LigneFactureInputSerializer(many=True, min_length=1)

    def validate_partenaire_id(self, value):
        from .models import Partenaire
        try:
            partenaire = Partenaire.objects.get(id=value)
        except Partenaire.DoesNotExist:
            raise serializers.ValidationError("Le partenaire n'existe pas.")
        if not partenaire.est_actif:
            raise serializers.ValidationError("Le partenaire est inactif.")
        return value

    def validate(self, data):
        if data['date_echeance'] < data['date_emission']:
            raise serializers.ValidationError(
                "La date d'échéance ne peut pas être antérieure à la date d'émission."
            )
        return data

    def _compute_totals(self, lignes_data):
        montant_ht = sum(
            Decimal(str(l['quantite'])) * Decimal(str(l['prix_unitaire']))
            for l in lignes_data
        )
        montant_taxe = sum(
            Decimal(str(l['quantite'])) * Decimal(str(l['prix_unitaire'])) * Decimal(str(l['taux_taxe'])) / Decimal('100')
            for l in lignes_data
        )
        montant_total = montant_ht + montant_taxe
        return montant_ht, montant_taxe, montant_total

    def to_command(self):
        lignes_data = self.validated_data['lignes']
        montant_ht, montant_taxe, montant_total = self._compute_totals(lignes_data)
        now = date.today()
        ref = self.validated_data.get('reference') or f"FACT-{now.strftime('%Y%m%d')}-{now.strftime('%H%M%S')}"
        return CreateInvoiceWithOpenItemCommand(
            partenaire_id=self.validated_data['partenaire_id'],
            reference=ref,
            date_emission=self.validated_data['date_emission'],
            date_echeance=self.validated_data['date_echeance'],
            montant_ht=montant_ht,
            montant_taxe=montant_taxe,
            montant_total=montant_total,
            devise=self.validated_data.get('devise', 'MGA'),
            notes=self.validated_data.get('notes', ''),
            lignes=[
                LigneFactureInput(
                    description=l['description'],
                    quantite=l['quantite'],
                    prix_unitaire=l['prix_unitaire'],
                    taux_taxe=l['taux_taxe'],
                )
                for l in lignes_data
            ],
        )


class FactureCreeeSerializer(serializers.Serializer):
    facture = FactureSerializer()
    poste_ouvert = PosteOuvertSerializer()
