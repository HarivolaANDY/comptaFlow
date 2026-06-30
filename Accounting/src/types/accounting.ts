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

// ============ Créance Module Types ============

export type PartnerType = 'Client' | 'Fournisseur';
export type ClientStatus = 'Actif' | 'Inactif';
export type InvoiceStatus = 'Impayé' | 'Payée' | 'Partiellement payée';

export interface Client {
  id: string;
  accountNumber: string;
  accountName: string;
  code: string;
  partnerName: string;
  partnerType: PartnerType;
  email: string;
  phone: string;
  address: string;
  fiscalId: string;
  status: ClientStatus;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceLine {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  total: number;
}

export interface Invoice {
  id: string;
  reference: string;
  clientId: string;
  clientName: string;
  issueDate: string;
  dueDate: string;
  currency: string;
  notes: string;
  paymentByInstallment: boolean;
  lines: InvoiceLine[];
  totalAmount: number;
  status: InvoiceStatus;
  lastPaymentDate?: string;
  remainingAmount?: number;
  createdAt: string;
  updatedAt: string;
}