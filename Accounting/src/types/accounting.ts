export interface Account {
  id: string;
  numero: string;
  intitule: string;
  classe: number;
  // « Actif/Passif » existe aussi dans le modèle Django et dans le formulaire.
  type: 'Actif' | 'Passif' | 'Charge' | 'Produit' | 'TVA' | 'Autre' | 'Actif/Passif';
  nature?: string;
  soldeInitial: number;
  createdAt: string;
  updatedAt: string;
}

// Compte tel qu'envoyé à l'API : l'identifiant et les horodatages viennent du backend.
export type AccountPayload = Omit<Account, 'id' | 'createdAt' | 'updatedAt'>;

export interface TransactionLine {
  id: string;
  accountId: string;
  accountNumber: string;
  accountName: string;
  debit?: number;
  credit?: number;
  calculatedAmount?: number;
  percentage?: number;
  nature?: string;
  allocations?: Array<{
    targetAccountId: string;
    percent: number;
    amount?: number;
  }>;
}

export interface JournalEntry {
  id: string;
  date: string;
  reference?: string;
  numeroEcriture: string;
  libelle: string;
  nature?: string;
  lines: TransactionLine[];
  createdAt: string;
  updatedAt: string;
}

export interface BalanceItem {
  accountId: string;
  accountNumber: string;
  accountName: string;
  totalDebit: number;
  totalCredit: number;
  solde: number;
  type: 'debiteur' | 'crediteur';
}

export interface BilanGroup {
  title: string;
  accounts: Array<{
    accountId: string;
    accountNumber: string;
    accountName: string;
    amount: number;
  }>;
  total: number;
}

export interface DateRange {
  start: string;
  end: string;
}

export interface FilterOptions {
  dateRange?: DateRange;
  accountTypes?: Account['type'][];
  searchTerm?: string;
  showZeroBalance?: boolean;
}

// Ligne d'écriture telle qu'envoyée à l'API Django : `account` porte
// l'identifiant du compte (clé étrangère côté backend).
export interface EntryLinePayload {
  account: string;
  debit: number | null;
  credit: number | null;
  calculatedAmount: number;
  percentage: number;
  nature: string | null;
}

export type EntryPayload = Omit<JournalEntry, 'id' | 'createdAt' | 'updatedAt' | 'lines'> & {
  lines: EntryLinePayload[];
};

// Ligne du grand livre : `accountNumber`/`accountName` ne sont renseignés que
// pour la vue globale ; le détail par compte les déduit de l'en-tête.
export interface LedgerMovement {
  date: string;
  numeroEcriture: string;
  libelle: string;
  reference?: string;
  accountNumber?: string;
  accountName?: string;
  debit?: number;
  credit?: number;
  solde: number;
}
