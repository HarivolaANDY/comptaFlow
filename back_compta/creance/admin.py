from django.contrib import admin
from .models import (
    Partenaire, DocumentFinancier, Facture, LigneFacture,
    PosteOuvert, Paiement, AffectationPaiement, Relance, Litige,
    EvaluationProvision, EcritureProvision, PassationPerte,
    HistoriquePosteOuvert, HistoriqueSoldePartenaire
)

@admin.register(Partenaire)
class PartenaireAdmin(admin.ModelAdmin):
    list_display = ('code', 'nom', 'type_partenaire', 'est_actif', 'created_at')
    list_filter = ('type_partenaire', 'est_actif')
    search_fields = ('code', 'nom', 'email')

@admin.register(DocumentFinancier)
class DocumentFinancierAdmin(admin.ModelAdmin):
    list_display = ('reference', 'partenaire', 'type_document', 'date_emission', 'montant_total', 'statut')
    list_filter = ('type_document', 'statut', 'date_emission')
    search_fields = ('reference', 'partenaire__nom')

class LigneFactureInline(admin.TabularInline):
    model = LigneFacture
    extra = 1

@admin.register(Facture)
class FactureAdmin(admin.ModelAdmin):
    list_display = ('reference', 'partenaire', 'type_document', 'date_emission', 'montant_total', 'statut', 'devise')
    list_filter = ('statut', 'devise')
    inlines = [LigneFactureInline]
    search_fields = ('reference', 'partenaire__nom')

@admin.register(LigneFacture)
class LigneFactureAdmin(admin.ModelAdmin):
    list_display = ('facture', 'numero_ligne', 'description', 'quantite', 'prix_unitaire', 'total_ligne')

@admin.register(PosteOuvert)
class PosteOuvertAdmin(admin.ModelAdmin):
    list_display = ('id', 'partenaire', 'type', 'montant_original', 'montant_restant', 'date_emission', 'date_echeance', 'statut')
    list_filter = ('type', 'statut', 'date_echeance')
    search_fields = ('partenaire__nom', 'document_source__reference')

@admin.register(Paiement)
class PaiementAdmin(admin.ModelAdmin):
    list_display = ('reference', 'partenaire', 'type_paiement', 'date_paiement', 'montant', 'statut')
    list_filter = ('type_paiement', 'statut', 'date_paiement')
    search_fields = ('reference', 'partenaire__nom')

@admin.register(AffectationPaiement)
class AffectationPaiementAdmin(admin.ModelAdmin):
    list_display = ('paiement', 'poste_ouvert', 'montant_affecte', 'created_at')

@admin.register(Relance)
class RelanceAdmin(admin.ModelAdmin):
    list_display = ('poste_ouvert', 'niveau', 'canal', 'prevu_le', 'envoye_le')
    list_filter = ('canal', 'niveau')

@admin.register(Litige)
class LitigeAdmin(admin.ModelAdmin):
    list_display = ('poste_ouvert', 'montant_conteste', 'statut', 'created_at')
    list_filter = ('statut',)

@admin.register(EvaluationProvision)
class EvaluationProvisionAdmin(admin.ModelAdmin):
    list_display = ('poste_ouvert', 'date_evaluation', 'taux_risque', 'montant_calcule')
    list_filter = ('date_evaluation',)

@admin.register(EcritureProvision)
class EcritureProvisionAdmin(admin.ModelAdmin):
    list_display = ('evaluation', 'ecriture_journal', 'montant', 'created_at')

@admin.register(PassationPerte)
class PassationPerteAdmin(admin.ModelAdmin):
    list_display = ('poste_ouvert', 'ecriture_journal', 'montant', 'date_passation')

@admin.register(HistoriquePosteOuvert)
class HistoriquePosteOuvertAdmin(admin.ModelAdmin):
    list_display = ('poste_ouvert', 'date_snapshot', 'montant_restant', 'jours_anciennete', 'statut')
    list_filter = ('date_snapshot', 'statut')

@admin.register(HistoriqueSoldePartenaire)
class HistoriqueSoldePartenaireAdmin(admin.ModelAdmin):
    list_display = ('partenaire', 'date_snapshot', 'total_creances', 'total_dettes', 'solde_net')
    list_filter = ('date_snapshot',)
