import django_filters
from django_filters import rest_framework as filters
from .models import (
    Partenaire, DocumentFinancier, PosteOuvert, Paiement,
    AffectationPaiement, Relance, Litige, EvaluationProvision,
    EcritureProvision, PassationPerte,
)


class PartenaireFilter(filters.FilterSet):
    nom = filters.CharFilter(lookup_expr='icontains')
    code = filters.CharFilter(lookup_expr='icontains')
    type_partenaire = filters.ChoiceFilter(choices=Partenaire.TYPE_PARTENAIRE_CHOICES)
    est_actif = filters.BooleanFilter()

    class Meta:
        model = Partenaire
        fields = ['nom', 'code', 'type_partenaire', 'est_actif']


class DocumentFinancierFilter(filters.FilterSet):
    reference = filters.CharFilter(lookup_expr='icontains')
    type_document = filters.ChoiceFilter(choices=DocumentFinancier.TYPE_DOCUMENT_CHOICES)
    statut = filters.ChoiceFilter(choices=DocumentFinancier.STATUT_CHOICES)
    partenaire = filters.NumberFilter()
    date_emission_after = filters.DateFilter(field_name='date_emission', lookup_expr='gte')
    date_emission_before = filters.DateFilter(field_name='date_emission', lookup_expr='lte')
    date_echeance_after = filters.DateFilter(field_name='date_echeance', lookup_expr='gte')
    date_echeance_before = filters.DateFilter(field_name='date_echeance', lookup_expr='lte')
    montant_min = filters.NumberFilter(field_name='montant_total', lookup_expr='gte')
    montant_max = filters.NumberFilter(field_name='montant_total', lookup_expr='lte')

    class Meta:
        model = DocumentFinancier
        fields = [
            'reference', 'type_document', 'statut', 'partenaire',
            'date_emission_after', 'date_emission_before',
            'date_echeance_after', 'date_echeance_before',
            'montant_min', 'montant_max',
        ]


class PosteOuvertFilter(filters.FilterSet):
    partenaire = filters.NumberFilter()
    partenaire_nom = filters.CharFilter(field_name='partenaire__nom', lookup_expr='icontains')
    type = filters.ChoiceFilter(choices=PosteOuvert.TYPE_CHOICES)
    statut = filters.ChoiceFilter(choices=PosteOuvert.STATUT_CHOICES)
    date_emission_after = filters.DateFilter(field_name='date_emission', lookup_expr='gte')
    date_emission_before = filters.DateFilter(field_name='date_emission', lookup_expr='lte')
    date_echeance_after = filters.DateFilter(field_name='date_echeance', lookup_expr='gte')
    date_echeance_before = filters.DateFilter(field_name='date_echeance', lookup_expr='lte')
    montant_restant_min = filters.NumberFilter(field_name='montant_restant', lookup_expr='gte')
    montant_restant_max = filters.NumberFilter(field_name='montant_restant', lookup_expr='lte')
    est_en_retard = filters.BooleanFilter(method='filter_est_en_retard')

    class Meta:
        model = PosteOuvert
        fields = [
            'partenaire', 'partenaire_nom', 'type', 'statut',
            'date_emission_after', 'date_emission_before',
            'date_echeance_after', 'date_echeance_before',
            'montant_restant_min', 'montant_restant_max',
        ]

    def filter_est_en_retard(self, queryset, name, value):
        from datetime import date
        if value:
            return queryset.filter(
                statut__in=['OUVERT', 'PARTIEL'],
                date_echeance__lt=date.today(),
            )
        return queryset


class PaiementFilter(filters.FilterSet):
    partenaire = filters.NumberFilter()
    type_paiement = filters.ChoiceFilter(choices=Paiement.TYPE_PAIEMENT_CHOICES)
    statut = filters.ChoiceFilter(choices=Paiement.STATUT_CHOICES)
    date_paiement_after = filters.DateFilter(field_name='date_paiement', lookup_expr='gte')
    date_paiement_before = filters.DateFilter(field_name='date_paiement', lookup_expr='lte')
    montant_min = filters.NumberFilter(field_name='montant', lookup_expr='gte')
    montant_max = filters.NumberFilter(field_name='montant', lookup_expr='lte')

    class Meta:
        model = Paiement
        fields = [
            'partenaire', 'type_paiement', 'statut',
            'date_paiement_after', 'date_paiement_before',
            'montant_min', 'montant_max',
        ]


class LitigeFilter(filters.FilterSet):
    poste_ouvert = filters.NumberFilter()
    statut = filters.ChoiceFilter(choices=Litige.STATUT_CHOICES)

    class Meta:
        model = Litige
        fields = ['poste_ouvert', 'statut']


class RelanceFilter(filters.FilterSet):
    poste_ouvert = filters.NumberFilter()
    niveau = filters.NumberFilter()
    envoye = filters.BooleanFilter(field_name='envoye_le', lookup_expr='isnull', exclude=True)

    class Meta:
        model = Relance
        fields = ['poste_ouvert', 'niveau']


class EvaluationProvisionFilter(filters.FilterSet):
    poste_ouvert = filters.NumberFilter()
    taux_risque_min = filters.NumberFilter(field_name='taux_risque', lookup_expr='gte')
    taux_risque_max = filters.NumberFilter(field_name='taux_risque', lookup_expr='lte')

    class Meta:
        model = EvaluationProvision
        fields = ['poste_ouvert', 'taux_risque_min', 'taux_risque_max']
