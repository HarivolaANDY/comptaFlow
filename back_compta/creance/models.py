from django.db import models

class Partenaire(models.Model):
    compte = models.OneToOneField('accounting.Account', on_delete=models.PROTECT, related_name='partenaire')
    code = models.CharField(max_length=50, unique=True)
    nom = models.CharField(max_length=255)

    TYPE_PARTENAIRE_CHOICES = [
        ('CLIENT', 'Client'),
        ('FOURNISSEUR', 'Fournisseur'),
        ('LES_DEUX', 'Client et Fournisseur'),
    ]
    type_partenaire = models.CharField(max_length=20, choices=TYPE_PARTENAIRE_CHOICES)

    email = models.EmailField(null=True, blank=True)
    telephone = models.CharField(max_length=50, null=True, blank=True)
    adresse = models.TextField(null=True, blank=True)
    identifiant_fiscal = models.CharField(max_length=100, null=True, blank=True)

    est_actif = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.code} - {self.nom} ({self.get_type_partenaire_display()})"


class DocumentFinancier(models.Model):
    partenaire = models.ForeignKey('Partenaire', on_delete=models.PROTECT, related_name='documents')

    TYPE_DOCUMENT_CHOICES = [
        ('FACTURE', 'Facture client'),
        ('AVOIR', 'Avoir'),
        ('ACOMPTE', 'Acompte'),
        ('FACTURE_FOURNISSEUR', 'Facture fournisseur'),
        ('AJUSTEMENT', 'Ajustement'),
    ]
    type_document = models.CharField(max_length=30, choices=TYPE_DOCUMENT_CHOICES)

    reference = models.CharField(max_length=50, unique=True)
    date_emission = models.DateField()
    date_echeance = models.DateField(null=True, blank=True)
    montant_total = models.DecimalField(max_digits=14, decimal_places=2)

    STATUT_CHOICES = [
        ('BROUILLON', 'Brouillon'),
        ('VALIDE', 'Validé'),
        ('ANNULE', 'Annulé'),
    ]
    statut = models.CharField(max_length=20, choices=STATUT_CHOICES, default='BROUILLON')

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=['reference']),
            models.Index(fields=['partenaire']),
            models.Index(fields=['type_document']),
            models.Index(fields=['date_emission']),
            models.Index(fields=['date_echeance']),
        ]

    def __str__(self):
        return f"{self.reference} ({self.get_type_document_display()})"


class Facture(DocumentFinancier):
    montant_ht = models.DecimalField(max_digits=14, decimal_places=2)
    montant_taxe = models.DecimalField(max_digits=14, decimal_places=2)
    devise = models.CharField(max_length=10, default='MGA')
    notes = models.TextField(null=True, blank=True)

    def __str__(self):
        return f"Facture {self.reference} - {self.partenaire.nom}"


class LigneFacture(models.Model):
    facture = models.ForeignKey('Facture', on_delete=models.CASCADE, related_name='lignes')
    numero_ligne = models.IntegerField()
    description = models.CharField(max_length=255)
    quantite = models.DecimalField(max_digits=10, decimal_places=2)
    prix_unitaire = models.DecimalField(max_digits=14, decimal_places=2)
    taux_taxe = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    total_ligne = models.DecimalField(max_digits=14, decimal_places=2)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=['facture', 'numero_ligne'])]

    def __str__(self):
        return f"Ligne {self.numero_ligne} de la facture {self.facture.reference}"


class PosteOuvert(models.Model):
    partenaire = models.ForeignKey('Partenaire', on_delete=models.PROTECT, related_name='postes_ouverts')
    document_source = models.ForeignKey('DocumentFinancier', on_delete=models.PROTECT, related_name='postes_ouverts')

    TYPE_CHOICES = [
        ('CREANCE', 'Créance'),
        ('DETTE', 'Dette'),
        ('ACOMPTE', 'Acompte'),
        ('AVOIR', 'Avoir'),
        ('AJUSTEMENT', 'Ajustement'),
    ]
    type = models.CharField(max_length=20, choices=TYPE_CHOICES)

    montant_original = models.DecimalField(max_digits=14, decimal_places=2)
    montant_restant = models.DecimalField(max_digits=14, decimal_places=2)

    date_emission = models.DateField()
    date_echeance = models.DateField(null=True, blank=True)

    STATUT_CHOICES = [
        ('OUVERT', 'Ouvert'),
        ('PARTIEL', 'Partiellement réglé'),
        ('SOLDE', 'Soldé'),
        ('LITIGE', 'En litige'),
        ('IRRECOUV', 'Passé en perte'),
        ('ANNULE', 'Annulé'),
    ]
    statut = models.CharField(max_length=20, choices=STATUT_CHOICES, default='OUVERT')

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=['partenaire', 'statut']),
            models.Index(fields=['partenaire', 'date_echeance']),
            models.Index(fields=['statut', 'date_echeance']),
            models.Index(fields=['document_source']),
        ]

    def __str__(self):
        return f"Poste {self.id} ({self.get_type_display()}) - {self.partenaire.nom} - Reste: {self.montant_restant}"


class Paiement(models.Model):
    partenaire = models.ForeignKey('Partenaire', on_delete=models.PROTECT, related_name='paiements')
    reference = models.CharField(max_length=50, unique=True)

    TYPE_PAIEMENT_CHOICES = [
        ('ENTRANT', 'Entrant (Encaissement)'),
        ('SORTANT', 'Sortant (Décaissement)'),
    ]
    type_paiement = models.CharField(max_length=20, choices=TYPE_PAIEMENT_CHOICES)

    date_paiement = models.DateField()
    montant = models.DecimalField(max_digits=14, decimal_places=2)

    STATUT_CHOICES = [
        ('EN_ATTENTE', 'En attente'),
        ('CONFIRME', 'Confirmé'),
        ('ANNULE', 'Annulé'),
    ]
    statut = models.CharField(max_length=20, choices=STATUT_CHOICES, default='EN_ATTENTE')

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Paiement {self.reference} - {self.montant} ({self.get_type_paiement_display()})"


class AffectationPaiement(models.Model):
    paiement = models.ForeignKey('Paiement', on_delete=models.PROTECT, related_name='affectations')
    poste_ouvert = models.ForeignKey('PosteOuvert', on_delete=models.PROTECT, related_name='affectations')
    montant_affecte = models.DecimalField(max_digits=14, decimal_places=2)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Affectation {self.montant_affecte} de {self.paiement.reference} vers Poste {self.poste_ouvert.id}"


class Relance(models.Model):
    poste_ouvert = models.ForeignKey('PosteOuvert', on_delete=models.PROTECT, related_name='relances')
    niveau = models.IntegerField()

    CANAL_CHOICES = [
        ('EMAIL', 'Email'),
        ('SMS', 'SMS'),
        ('APPEL', 'Appel téléphonique'),
    ]
    canal = models.CharField(max_length=20, choices=CANAL_CHOICES)

    prevu_le = models.DateTimeField()
    envoye_le = models.DateTimeField(null=True, blank=True)
    notes = models.TextField(null=True, blank=True)

    def __str__(self):
        return f"Relance niveau {self.niveau} pour Poste {self.poste_ouvert.id}"


class Litige(models.Model):
    poste_ouvert = models.ForeignKey('PosteOuvert', on_delete=models.PROTECT, related_name='litiges')
    montant_conteste = models.DecimalField(max_digits=14, decimal_places=2)
    motif = models.TextField()

    STATUT_CHOICES = [
        ('OUVERT', 'Ouvert'),
        ('EN_EXAMEN', 'En examen'),
        ('RESOLU', 'Résolu'),
        ('REJETE', 'Rejeté'),
    ]
    statut = models.CharField(max_length=20, choices=STATUT_CHOICES, default='OUVERT')

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Litige sur Poste {self.poste_ouvert.id} - Montant: {self.montant_conteste}"


class EvaluationProvision(models.Model):
    poste_ouvert = models.ForeignKey('PosteOuvert', on_delete=models.PROTECT, related_name='evaluations_provision')
    date_evaluation = models.DateField()
    taux_risque = models.DecimalField(max_digits=5, decimal_places=2)
    montant_calcule = models.DecimalField(max_digits=14, decimal_places=2)
    notes = models.TextField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Prov. Poste {self.poste_ouvert.id} au {self.date_evaluation} ({self.taux_risque}%)"


class EcritureProvision(models.Model):
    evaluation = models.ForeignKey('EvaluationProvision', on_delete=models.PROTECT, related_name='ecritures')
    ecriture_journal = models.ForeignKey('accounting.JournalEntry', on_delete=models.PROTECT, related_name='ecritures_provision')
    montant = models.DecimalField(max_digits=14, decimal_places=2)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Ecriture Prov {self.montant} pour Eval {self.evaluation.id}"


class PassationPerte(models.Model):
    poste_ouvert = models.ForeignKey('PosteOuvert', on_delete=models.PROTECT, related_name='passations_perte')
    ecriture_journal = models.ForeignKey('accounting.JournalEntry', on_delete=models.PROTECT, related_name='passations_perte')
    montant = models.DecimalField(max_digits=14, decimal_places=2)
    motif = models.TextField()
    date_passation = models.DateField()
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Perte {self.montant} sur Poste {self.poste_ouvert.id}"


class HistoriquePosteOuvert(models.Model):
    poste_ouvert = models.ForeignKey('PosteOuvert', on_delete=models.PROTECT, related_name='historiques')
    date_snapshot = models.DateField()
    montant_restant = models.DecimalField(max_digits=14, decimal_places=2)
    jours_anciennete = models.IntegerField()
    statut = models.CharField(max_length=20)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=['poste_ouvert', 'date_snapshot'])]

    def __str__(self):
        return f"Histo Poste {self.poste_ouvert.id} au {self.date_snapshot}"


class HistoriqueSoldePartenaire(models.Model):
    partenaire = models.ForeignKey('Partenaire', on_delete=models.PROTECT, related_name='historiques_solde')
    date_snapshot = models.DateField()
    total_creances = models.DecimalField(max_digits=14, decimal_places=2)
    total_dettes = models.DecimalField(max_digits=14, decimal_places=2)
    solde_net = models.DecimalField(max_digits=14, decimal_places=2)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=['partenaire', 'date_snapshot'])]

    def __str__(self):
        return f"Histo Solde {self.partenaire.nom} au {self.date_snapshot} - Net: {self.solde_net}"
