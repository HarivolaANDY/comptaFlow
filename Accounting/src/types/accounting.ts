export interface Account {
  id: string;
  numero: string;
  intitule: string;
  classe: number;
  type: 'Actif' | 'Passif' | 'Charge' | 'Produit' | 'TVA' | 'Autre';
  nature?: string;
  soldeInitial: number;
  createdAt: string;
  updatedAt: string;
}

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