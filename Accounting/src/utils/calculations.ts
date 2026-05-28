<<<<<<< HEAD
import Papa from 'papaparse';
=======
>>>>>>> autre/main
import { Account, JournalEntry, BalanceItem, TransactionLine } from '../types/accounting';

export const calculateVatAmount = (amount: number, vatPercent: number): number => {
  return (amount * vatPercent) / 100;
};

export const calculateHtFromTtc = (ttcAmount: number, vatPercent: number): number => {
  return ttcAmount / (1 + vatPercent / 100);
};

export const calculateTtcFromHt = (htAmount: number, vatPercent: number): number => {
  return htAmount * (1 + vatPercent / 100);
};

export const calculateBalance = (entries: JournalEntry[], accounts: Account[]): BalanceItem[] => {
  const balanceMap = new Map<string, BalanceItem>();
<<<<<<< HEAD
  const numeroToId = new Map<string, string>();

=======
  // Helper: map account numero -> id for resolving lines that reference numero
  const numeroToId = new Map<string, string>();

  // Initialize with accounts (keyed by id)
>>>>>>> autre/main
  accounts.forEach(account => {
    balanceMap.set(account.id, {
      accountId: account.id,
      accountNumber: account.numero,
      accountName: account.intitule,
      totalDebit: account.soldeInitial > 0 ? account.soldeInitial : 0,
      totalCredit: account.soldeInitial < 0 ? Math.abs(account.soldeInitial) : 0,
<<<<<<< HEAD
                   solde: account.soldeInitial,
                   type: account.soldeInitial >= 0 ? 'debiteur' : 'crediteur'
=======
      solde: account.soldeInitial,
      type: account.soldeInitial >= 0 ? 'debiteur' : 'crediteur'
>>>>>>> autre/main
    });
    numeroToId.set(String(account.numero), account.id);
  });

<<<<<<< HEAD
  const norm = (s?: string) => (s || '').toString().trim();

  const resolveBalanceForLine = (line: TransactionLine) => {
    const aId = norm(line.accountId);
    const aNum = norm(line.accountNumber);
    if (aId && balanceMap.has(aId)) return balanceMap.get(aId)!;
    if (aNum && numeroToId.has(aNum)) return balanceMap.get(numeroToId.get(aNum)!)!;
    if (aId && numeroToId.has(aId)) return balanceMap.get(numeroToId.get(aId)!)!;
    return undefined;
  };

=======
  // Normalize helper
  const norm = (s?: string) => (s || '').toString().trim();

  // Utility to resolve the correct BalanceItem for a line (by id or by numero)
  const resolveBalanceForLine = (line: TransactionLine) => {
    const aId = norm(line.accountId);
    const aNum = norm(line.accountNumber);

    // 1) Exact match by account id
    if (aId && balanceMap.has(aId)) return balanceMap.get(aId)!;

    // 2) Exact match by account numero -> id map
    if (aNum && numeroToId.has(aNum)) return balanceMap.get(numeroToId.get(aNum)!)!;

    // 3) If accountId actually contains a numero (API oddness), map it
    if (aId && numeroToId.has(aId)) return balanceMap.get(numeroToId.get(aId)!)!;

    // No match: return undefined so caller can decide to create an 'unknown' bucket
    return undefined;
  };

  // Calculate totals from entries
>>>>>>> autre/main
  entries.forEach(entry => {
    entry.lines.forEach(line => {
      const balance = resolveBalanceForLine(line);
      if (balance) {
        if (line.debit) {
          balance.totalDebit += line.debit;
          balance.solde += line.debit;
        }
        if (line.credit) {
          balance.totalCredit += line.credit;
          balance.solde -= line.credit;
        }
        balance.type = balance.solde >= 0 ? 'debiteur' : 'crediteur';
      } else {
<<<<<<< HEAD
=======
        // Create or update an 'unknown' balance bucket keyed by accountNumber to avoid
        // accidentally overwriting existing accounts when API references differ.
>>>>>>> autre/main
        const aNum = norm(line.accountNumber) || norm(line.accountId) || 'unknown';
        const unknownKey = `unknown:${aNum}`;
        if (!balanceMap.has(unknownKey)) {
          balanceMap.set(unknownKey, {
            accountId: unknownKey,
            accountNumber: aNum,
            accountName: line.accountName || 'Compte inconnu',
            totalDebit: 0,
            totalCredit: 0,
            solde: 0,
            type: 'debiteur'
          });
        }
        const unknownBalance = balanceMap.get(unknownKey)!;
        if (line.debit) {
          unknownBalance.totalDebit += line.debit;
          unknownBalance.solde += line.debit;
        }
        if (line.credit) {
          unknownBalance.totalCredit += line.credit;
          unknownBalance.solde -= line.credit;
        }
        unknownBalance.type = unknownBalance.solde >= 0 ? 'debiteur' : 'crediteur';
      }
    });
  });

  return Array.from(balanceMap.values());
};

export const calculateAccountBalance = (
  accountId: string,
  entries: JournalEntry[],
  account: Account
): Array<{
  date: string;
  numeroEcriture: string;
  libelle: string;
  reference?: string;
  debit?: number;
  credit?: number;
  solde: number;
}> => {
<<<<<<< HEAD
  const movements: any[] = [];
  let currentBalance = account.soldeInitial;

  const sortedEntries = entries
  .filter(entry => entry.lines.some(line => (
    line.accountId === accountId ||
    line.accountNumber === account.numero ||
    line.accountId === account.numero
  )))
  .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  sortedEntries.forEach(entry => {
    entry.lines
    .filter(line => (
      line.accountId === accountId ||
      line.accountNumber === account.numero ||
      line.accountId === account.numero
    ))
    .forEach(line => {
      if (line.debit) currentBalance += line.debit;
      if (line.credit) currentBalance -= line.credit;

      movements.push({
        date: entry.date,
        numeroEcriture: entry.numeroEcriture,
        libelle: entry.libelle,
        reference: entry.reference,
        debit: line.debit,
        credit: line.credit,
        solde: currentBalance
      });
    });
=======
  const movements: Array<{
    date: string;
    numeroEcriture: string;
    libelle: string;
    reference?: string;
    debit?: number;
    credit?: number;
    solde: number;
  }> = [];

  let currentBalance = account.soldeInitial;

  // Sort entries by date
  const sortedEntries = entries
    .filter(entry => entry.lines.some(line => (
      // match by accountId OR by accountNumber/numero
      line.accountId === accountId ||
      line.accountNumber === account.numero ||
      line.accountId === account.numero
    )))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  sortedEntries.forEach(entry => {
    entry.lines
      .filter(line => (
        line.accountId === accountId ||
        line.accountNumber === account.numero ||
        line.accountId === account.numero
      ))
      .forEach(line => {
        if (line.debit) currentBalance += line.debit;
        if (line.credit) currentBalance -= line.credit;

        movements.push({
          date: entry.date,
          numeroEcriture: entry.numeroEcriture,
          libelle: entry.libelle,
          reference: entry.reference,
          debit: line.debit,
          credit: line.credit,
          solde: currentBalance
        });
      });
>>>>>>> autre/main
  });

  return movements;
};

export const validateEntry = (lines: TransactionLine[]): { isValid: boolean; errors: string[] } => {
  const errors: string[] = [];
<<<<<<< HEAD
=======
  
>>>>>>> autre/main
  if (lines.length === 0) {
    errors.push('Au moins une ligne est requise');
    return { isValid: false, errors };
  }
<<<<<<< HEAD
  const totalDebit = lines.reduce((sum, line) => sum + (line.debit || 0), 0);
  const totalCredit = lines.reduce((sum, line) => sum + (line.credit || 0), 0);
  if (Math.abs(totalDebit - totalCredit) > 0.01) {
    errors.push(`L'écriture n'est pas équilibrée. Débit: ${totalDebit}, Crédit: ${totalCredit}`);
  }
  lines.forEach((line, index) => {
    if (!line.accountId) errors.push(`Ligne ${index + 1}: Compte manquant`);
    if (!line.debit && !line.credit) errors.push(`Ligne ${index + 1}: Montant manquant`);
    if (line.debit && line.credit) errors.push(`Ligne ${index + 1}: Une ligne ne peut pas avoir à la fois un débit et un crédit`);
  });
=======

  const totalDebit = lines.reduce((sum, line) => sum + (line.debit || 0), 0);
  const totalCredit = lines.reduce((sum, line) => sum + (line.credit || 0), 0);

  if (Math.abs(totalDebit - totalCredit) > 0.01) {
    errors.push(`L'écriture n'est pas équilibrée. Débit: ${totalDebit}, Crédit: ${totalCredit}`);
  }

  lines.forEach((line, index) => {
    if (!line.accountId) {
      errors.push(`Ligne ${index + 1}: Compte manquant`);
    }
    if (!line.debit && !line.credit) {
      errors.push(`Ligne ${index + 1}: Montant manquant`);
    }
    if (line.debit && line.credit) {
      errors.push(`Ligne ${index + 1}: Une ligne ne peut pas avoir à la fois un débit et un crédit`);
    }
  });

>>>>>>> autre/main
  return { isValid: errors.length === 0, errors };
};

export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR'
  }).format(amount);
};

export const formatDate = (date: string): string => {
  return new Intl.DateTimeFormat('fr-FR').format(new Date(date));
};

export const exportToCSV = (data: any[], filename: string): void => {
<<<<<<< HEAD
  const csv = Papa.unparse(data);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
=======
  const Papa = require('papaparse');
  const csv = Papa.unparse(data);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
>>>>>>> autre/main
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
<<<<<<< HEAD
  URL.revokeObjectURL(url); // Libère la mémoire
};
=======
};
>>>>>>> autre/main
