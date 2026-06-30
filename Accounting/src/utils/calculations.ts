import Papa from 'papaparse';
import { Account, JournalEntry, BalanceItem, TransactionLine } from '../types/accounting';

export const calculateVatAmount = (amount: number, vatPercent: number): number => {
  return (amount * vatPercent) / 100;
};

export const getAccountType = (account?: Account | null): 'Actif' | 'Passif' | 'Charge' | 'Produit' | 'Autre' => {
  if (!account) return 'Autre';

  const explicitType = (account.type || '').trim();
  if (explicitType === 'Actif' || explicitType === 'Passif' || explicitType === 'Charge' || explicitType === 'Produit') {
    return explicitType;
  }

  const text = `${account.numero || ''} ${account.intitule || ''}`.toLowerCase();
  if (/client|banque|caisse|immobil|matière|stock|produit en cours|produits finis|actif/.test(text)) {
    return 'Actif';
  }
  if (/fournisseur|dettes?|emprunt|capital|passif|salaires dus|provision|résultat/.test(text)) {
    return 'Passif';
  }
  if (/achat|charge|fourniture|salair|social|intérêt|amort|provision/.test(text)) {
    return 'Charge';
  }
  if (/vente|service|produit|subvention|reprise/.test(text)) {
    return 'Produit';
  }

  if (account.classe === 2 || account.classe === 3 || account.classe === 5) return 'Actif';
  if (account.classe === 1 || account.classe === 4) return 'Passif';

  return 'Autre';
};

export const isActifAccount = (account?: Account | null): boolean => getAccountType(account) === 'Actif';
export const isPassifAccount = (account?: Account | null): boolean => getAccountType(account) === 'Passif';

export const calculateHtFromTtc = (ttcAmount: number, vatPercent: number): number => {
  return ttcAmount / (1 + vatPercent / 100);
};

export const calculateTtcFromHt = (htAmount: number, vatPercent: number): number => {
  return htAmount * (1 + vatPercent / 100);
};

export const calculateBalance = (entries: JournalEntry[], accounts: Account[]): BalanceItem[] => {
  const balanceMap = new Map<string, BalanceItem>();
  const numeroToId = new Map<string, string>();

  // Helper: Détermine si un compte est normalement débiteur
  const isNormallyDebit = (type: string): boolean => {
    return type === 'Actif' || type === 'Charge';
  };

  accounts.forEach(account => {
    // Dissocier le solde initial en débit/crédit selon la nature du compte
    let totalDebit = 0;
    let totalCredit = 0;

    if (account.soldeInitial !== 0) {
      if (isNormallyDebit(account.type)) {
        // Compte d'Actif ou Charge: normalement débiteur
        if (account.soldeInitial > 0) {
          totalDebit = account.soldeInitial;
        } else {
          totalCredit = Math.abs(account.soldeInitial);
        }
      } else {
        // Compte de Passif ou Produit ou TVA: normalement créditeur
        if (account.soldeInitial > 0) {
          totalCredit = account.soldeInitial;
        } else {
          totalDebit = Math.abs(account.soldeInitial);
        }
      }
    }

    balanceMap.set(account.id, {
      accountId: account.id,
      accountNumber: account.numero,
      accountName: account.intitule,
      totalDebit,
      totalCredit,
      solde: totalDebit - totalCredit,
      type: (totalDebit - totalCredit) >= 0 ? 'debiteur' : 'crediteur',
    });
    numeroToId.set(String(account.numero), account.id);
  });

  const norm = (s?: string) => (s || '').toString().trim();

  const resolveBalanceForLine = (line: TransactionLine) => {
    const aId = norm(line.accountId);
    const aNum = norm(line.accountNumber);
    if (aId && balanceMap.has(aId)) return balanceMap.get(aId)!;
    if (aNum && numeroToId.has(aNum)) return balanceMap.get(numeroToId.get(aNum)!)!;
    if (aId && numeroToId.has(aId)) return balanceMap.get(numeroToId.get(aId)!)!;
    return undefined;
  };

  entries.forEach(entry => {
    entry.lines.forEach(line => {
      const balance = resolveBalanceForLine(line);
      if (balance) {
        if (line.debit) {
          balance.totalDebit += line.debit;
        }
        if (line.credit) {
          balance.totalCredit += line.credit;
        }
        // Recalculate solde as totalDebit - totalCredit
        balance.solde = balance.totalDebit - balance.totalCredit;
        balance.type = balance.solde >= 0 ? 'debiteur' : 'crediteur';
      } else {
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
        }
        if (line.credit) {
          unknownBalance.totalCredit += line.credit;
        }
        // Recalculate solde as totalDebit - totalCredit
        unknownBalance.solde = unknownBalance.totalDebit - unknownBalance.totalCredit;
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
  const movements: any[] = [];
  let currentBalance = account.soldeInitial;

  // Helper: Détermine si un compte est normalement débiteur
  const isNormallyDebit = (type: string): boolean => {
    return type === 'Actif' || type === 'Charge';
  };

  // Ajouter une ligne pour le solde initial s'il existe
  if (account.soldeInitial !== 0) {
    let debit;
    let credit;

    // Placer dans la bonne colonne selon le type de compte
    if (isNormallyDebit(account.type)) {
      // Compte d'Actif ou Charge: normally debit
      if (account.soldeInitial > 0) {
        debit = account.soldeInitial;
      } else {
        credit = Math.abs(account.soldeInitial);
      }
    } else {
      // Compte de Passif/Produit/TVA: normally credit
      if (account.soldeInitial > 0) {
        credit = account.soldeInitial;
      } else {
        debit = Math.abs(account.soldeInitial);
      }
    }

    movements.push({
      date: new Date(new Date().getFullYear(), 0, 1).toISOString().split('T')[0], // 01/01
      numeroEcriture: 'INITIAL',
      libelle: 'Solde initial',
      reference: account.numero,
      debit,
      credit,
      solde: account.soldeInitial,
    });
  }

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
  });

  return movements;
};

export const validateEntry = (lines: TransactionLine[]): { isValid: boolean; errors: string[] } => {
  const errors: string[] = [];
  if (lines.length === 0) {
    errors.push('Au moins une ligne est requise');
    return { isValid: false, errors };
  }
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
  return { isValid: errors.length === 0, errors };
};

export const calculateLineTotal = (quantity: number, unitPrice: number, taxRate: number): number => {
  const subtotal = quantity * unitPrice;
  const tax = subtotal * (taxRate / 100);
  return subtotal + tax;
};

export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('fr-MG', {
    style: 'currency',
    currency: 'MGA',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  }).format(amount);
};

export const formatDate = (date: string): string => {
  return new Intl.DateTimeFormat('fr-FR').format(new Date(date));
};

export const exportToCSV = (data: any[], filename: string): void => {
  const csv = Papa.unparse(data, { delimiter: ';' });
  // Préfixer avec le BOM UTF-8 (\uFEFF) pour qu'Excel (notamment sous Windows)
  // détecte correctement l'encodage et affiche les accents français correctement.
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url); // Libère la mémoire
};

export const exportToJSON = (data: any[], filename: string): void => {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url); // Libère la mémoire
};