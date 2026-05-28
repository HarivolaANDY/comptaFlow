<<<<<<< HEAD
=======
<<<<<<< HEAD
>>>>>>> autre/main
# Template Application Comptable - React TypeScript

Une application comptable complète développée en React + TypeScript + TailwindCSS, conçue pour être facilement adaptable avec un backend.

## 🚀 Démarrage Rapide

```bash
# Installation des dépendances
npm install

# Lancement du serveur de développement
npm run dev

# Build de production
npm run build
```

L'application sera accessible sur `http://localhost:5173`

## 📁 Structure du Projet

```
src/
├── components/          # Composants réutilisables
│   ├── Layout/         # Layout principal (Sidebar, Header)
│   ├── UI/             # Composants UI génériques (Table, Modal, Button)
│   └── Forms/          # Formulaires spécialisés
├── pages/              # Pages de l'application
│   ├── Journal.tsx     # Journal général
│   ├── GrandLivre.tsx  # Grand livre
│   ├── Balance.tsx     # Balance des comptes
│   ├── PCG.tsx         # Plan comptable général
│   └── Bilan.tsx       # Bilan et compte de résultat
├── data/               # Données de test (fixtures JSON)
│   ├── accounts.json   # Plan comptable
│   └── journal.json    # Écritures comptables
├── types/              # Définitions TypeScript
├── utils/              # Utilitaires et calculs
├── hooks/              # Hooks React personnalisés
└── main.tsx           # Point d'entrée
```

## 🔧 Fonctionnalités

### 1. Journal Général (`/journal`)
- Saisie d'écritures comptables multi-lignes
- Gestion automatique de la TVA
- Validation d'équilibre débit/crédit
- Regroupement par date avec nature d'opération
- Filtrage par période et export CSV
- Support des allocations (répartition sur plusieurs comptes)

### 2. Grand Livre (`/grand-livre`)
- Consultation des mouvements par compte
- Calcul des soldes cumulés
- Filtrage par compte et période
- Export PDF/CSV des fiches compte

### 3. Balance (`/balance`)
- Récapitulatif des soldes par compte
- Vérification automatique de l'équilibre
- Totaux par classe de compte
- Export avec filtres personnalisés

### 4. Plan Comptable (`/pcg`)
- Interface CRUD pour les comptes
- Import/export du plan comptable
- Organisation par classe (1-8)
- Types : Actif, Passif, Charge, Produit, TVA

### 5. Bilan & Résultat (`/bilan`)
- Bilan comptable (Actif/Passif)
- Compte de résultat (Charges/Produits)
- Calculs automatiques des totaux
- Visualisation de l'équilibre/résultat

## 📊 Modèles de Données

### Compte (`Account`)
```typescript
interface Account {
  id: string;
  numero: string;        // Ex: "411000"
  intitule: string;      // Ex: "Clients"
  classe: number;        // 1-8
  type: 'Actif' | 'Passif' | 'Charge' | 'Produit' | 'TVA' | 'Autre';
  nature?: string;       // Ex: "Créance"
  soldeInitial: number;
  createdAt: string;
  updatedAt: string;
}
```

### Écriture (`JournalEntry`)
```typescript
interface JournalEntry {
  id: string;
  date: string;          // ISO date
  reference?: string;    // Ex: "FAC001"
  numeroEcriture: string;
  libelle: string;       // Description
  nature?: string;       // Nature de l'opération
  lines: TransactionLine[];
  createdAt: string;
  updatedAt: string;
}
```

### Ligne d'Écriture (`TransactionLine`)
```typescript
interface TransactionLine {
  id: string;
  accountId: string;
  accountNumber: string;
  accountName: string;
  debit?: number;
  credit?: number;
  vatPercent?: number;   // Pourcentage TVA
  taxAmount?: number;    // Montant TVA calculé
  tag?: 'transport' | 'rrr' | 'exonere' | 'autre';
  htTtc: 'ht' | 'ttc';
  allocations?: Array<{  // Répartition sur plusieurs comptes
    targetAccountId: string;
    percent: number;
    amount?: number;
  }>;
}
```

## 🔌 Connexion Backend Future

### Endpoints API suggérés

```typescript
// Plan Comptable
GET    /api/accounts
POST   /api/accounts
PUT    /api/accounts/:id
DELETE /api/accounts/:id

// Journal
GET    /api/journal?start=date&end=date
POST   /api/journal
PUT    /api/journal/:id
DELETE /api/journal/:id

// Rapports
GET    /api/balance?start=date&end=date
GET    /api/grand-livre/:accountId?start=date&end=date
GET    /api/bilan?start=date&end=date&type=bilan|resultat
```

### Remplacement des fixtures

1. **Remplacer les hooks localStorage** :
   ```typescript
   // Actuel
   const [accounts] = useLocalStorage<Account[]>('accounts', defaultData);
   
   // Backend
   const { data: accounts } = useQuery('accounts', () => fetchAccounts());
   ```

2. **Intégrer une librairie de requêtes** (React Query / SWR)

3. **Adapter les utilitaires d'export** pour récupérer les données via API

## 🛠 Technologies Utilisées

- **React 18** + **TypeScript** - Framework principal
- **Vite** - Build tool et dev server
- **React Router** - Routage côté client
- **TailwindCSS** - Styling et design system
- **React Hook Form** + **Zod** - Gestion des formulaires et validation
- **Lucide React** - Icônes
- **PapaParse** + **SheetJS** + **jsPDF** - Export de données

## 🎨 Personnalisation

### Couleurs du thème
Les couleurs principales sont définies dans les classes Tailwind :
- Primaire : `blue-600`
- Secondaire : `gray-600`
- Succès : `green-600`
- Attention : `orange-600`
- Erreur : `red-600`

### Responsive Design
- Mobile : `< 768px` - Layout empilé, sidebar collapsible
- Tablette : `768px - 1024px` - Layout adaptatif
- Desktop : `> 1024px` - Layout complet avec sidebar fixe

## 📝 Développement

### Ajout d'une nouvelle page
1. Créer le composant dans `src/pages/`
2. Ajouter la route dans `src/App.tsx`
3. Ajouter le lien dans `src/components/Layout/Sidebar.tsx`

### Ajout d'un nouveau modèle
1. Définir l'interface dans `src/types/accounting.ts`
2. Créer les fixtures dans `src/data/`
3. Ajouter les utilitaires de calcul dans `src/utils/calculations.ts`

### Personnalisation des exports
Les fonctions d'export sont centralisées dans `src/utils/calculations.ts` et peuvent être facilement modifiées pour changer les formats ou ajouter de nouveaux types d'export.

## 🔍 Tests

Pour vérifier l'intégrité des calculs :
- Vérifier que total débit = total crédit dans le journal
- Vérifier les soldes dans la balance
- Contrôler l'équilibre du bilan

## 📄 Licence

Ce template est fourni à des fins éducatives et de développement. Adaptez selon vos besoins spécifiques.
<<<<<<< HEAD
=======
=======
# Comptabilit-
>>>>>>> e5b50f27b34a2cf83d07fd4fa62301d6372524f0
>>>>>>> autre/main
