import { createAsyncThunk } from '@reduxjs/toolkit';
import { exportToCSV } from '../../../utils/calculations';

type BilanItem = {
  // accept both snake_case (from external) and camelCase (internal)
  numero_compte?: string;
  intitule?: string;
  total_debit?: number;
  total_credit?: number;
  accountNumber?: string;
  accountName?: string;
  totalDebit?: number;
  totalCredit?: number;
  solde?: number;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

// Acceptable shapes:
//  - { source: 'balance', items: [...] }
//  - an array of objects where each object contains either the fields
//      (numero_compte, intitule, total_debit, total_credit, solde)
//    or
//      (accountNumber, accountName, totalDebit, totalCredit, solde)
const pickItems = (data: unknown): BilanItem[] => {
  if (isRecord(data) && data.source === 'balance' && Array.isArray(data.items)) {
    return data.items as BilanItem[];
  }
  if (Array.isArray(data)) {
    return data as BilanItem[];
  }
  if (isRecord(data) && Array.isArray(data.data)) {
    // defensive: some callers may wrap payload
    return data.data as BilanItem[];
  }
  throw new Error('Source invalide : les données fournies ne proviennent pas d\'une balance comptable');
};

export const exportBilan = createAsyncThunk(
  'bilan/export',
  async ({ type, data }: { type: 'bilan' | 'resultat'; data: unknown }) => {
    const items = pickItems(data);

    if (items.length === 0) {
      throw new Error('Données de la balance vides ou mal formées');
    }

    const isBalanceShape = items.every((it) => (
      ('numero_compte' in it && 'intitule' in it && 'total_debit' in it && 'total_credit' in it && 'solde' in it) ||
      ('accountNumber' in it && 'accountName' in it && 'totalDebit' in it && 'totalCredit' in it && 'solde' in it)
    ));

    if (!isBalanceShape) {
      throw new Error('Source invalide : chaque élément doit correspondre à la forme d\'une balance comptable');
    }

    // Compute totals (use whichever field exists)
    const totalDebit = items.reduce((sum, it) => sum + (it.totalDebit ?? it.total_debit ?? 0), 0);
    const totalCredit = items.reduce((sum, it) => sum + (it.totalCredit ?? it.total_credit ?? 0), 0);

    // Strict equality required (no tolerance unless specified)
    if (Math.abs(totalDebit - totalCredit) > Number.EPSILON) {
      throw new Error(`Balance non équilibrée : total débit (${totalDebit}) ≠ total crédit (${totalCredit})`);
    }

    // Normalize to export fields
    const exportData = items.map(it => ({
      numero_compte: it.numero_compte ?? it.accountNumber ?? '',
      intitule: it.intitule ?? it.accountName ?? '',
      total_debit: it.total_debit ?? it.totalDebit ?? 0,
      total_credit: it.total_credit ?? it.totalCredit ?? 0,
      solde: it.solde ?? 0
    }));

    // Use existing utility to export CSV
    exportToCSV(exportData, `bilan-${type}.csv`);
  }
);
