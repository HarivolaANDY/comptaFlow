from rest_framework import serializers
from accounting.models import Account, JournalEntry
from .models import (
    Partenaire, DocumentFinancier, Facture, LigneFacture,
    PosteOuvert, Paiement, AffectationPaiement, Relance, Litige,
    EvaluationProvision, EcritureProvision, PassationPerte,
    HistoriquePosteOuvert, HistoriqueSoldePartenaire
)

# Serializers en lecture seule pour les modèles d'accounting à utiliser dans creance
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


# Serializers pour l'application creance
class PartenaireSerializer(serializers.ModelSerializer):
    compte_details = AccountSimpleSerializer(source='compte', read_only=True)

    class Meta:
        model = Partenaire
        fields = [
            'id', 'compte', 'compte_details', 'code', 'nom', 
            'type_partenaire', 'email', 'telephone', 'adresse', 
            'identifiant_fiscal', 'est_actif', 'created_at', 'updated_at'
        ]


class LigneFactureSerializer(serializers.ModelSerializer):
    class Meta:
        model = LigneFacture
        fields = ['id', 'numero_ligne', 'description', 'quantite', 'prix_unitaire', 'taux_taxe', 'total_ligne', 'created_at']


class FactureSerializer(serializers.ModelSerializer):
    lignes = LigneFactureSerializer(many=True, read_only=True)
    partenaire_nom = serializers.ReadOnlyField(source='partenaire.nom')

    class Meta:
        model = Facture
        fields = [
            'id', 'partenaire', 'partenaire_nom', 'type_document', 'reference', 
            'date_emission', 'date_echeance', 'montant_total', 'statut', 
            'montant_ht', 'montant_taxe', 'devise', 'notes', 'lignes', 
            'created_at', 'updated_at'
        ]


class DocumentFinancierSerializer(serializers.ModelSerializer):
    partenaire_nom = serializers.ReadOnlyField(source='partenaire.nom')

    class Meta:
        model = DocumentFinancier
        fields = [
            'id', 'partenaire', 'partenaire_nom', 'type_document', 'reference', 
            'date_emission', 'date_echeance', 'montant_total', 'statut', 
            'created_at', 'updated_at'
        ]


class PosteOuvertSerializer(serializers.ModelSerializer):
    partenaire_nom = serializers.ReadOnlyField(source='partenaire.nom')
    document_reference = serializers.ReadOnlyField(source='document_source.reference')

    class Meta:
        model = PosteOuvert
        fields = [
            'id', 'partenaire', 'partenaire_nom', 'document_source', 'document_reference',
            'type', 'montant_original', 'montant_restant', 'date_emission', 
            'date_echeance', 'statut', 'created_at', 'updated_at'
        ]


class PaiementSerializer(serializers.ModelSerializer):
    partenaire_nom = serializers.ReadOnlyField(source='partenaire.nom')

    class Meta:
        model = Paiement
        fields = [
            'id', 'partenaire', 'partenaire_nom', 'reference', 'type_paiement', 
            'date_paiement', 'montant', 'statut', 'created_at', 'updated_at'
        ]


class AffectationPaiementSerializer(serializers.ModelSerializer):
    class Meta:
        model = AffectationPaiement
        fields = ['id', 'paiement', 'poste_ouvert', 'montant_affecte', 'created_at']


class RelanceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Relance
        fields = ['id', 'poste_ouvert', 'niveau', 'canal', 'prevu_le', 'envoye_le', 'notes']


class LitigeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Litige
        fields = ['id', 'poste_ouvert', 'montant_conteste', 'motif', 'statut', 'created_at']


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
