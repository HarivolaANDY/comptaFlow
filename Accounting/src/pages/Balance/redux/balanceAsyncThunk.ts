import { createAsyncThunk } from '@reduxjs/toolkit';
import { exportToCSV } from '../../../utils/calculations';
import type { BalanceItem, DateRange } from '../../../types/accounting';

export const exportBalance = createAsyncThunk(
  'balance/export',
  async ({ balanceData, dateRange }: { balanceData: BalanceItem[]; dateRange: DateRange }) => {
    const exportData = balanceData.map(item => ({
      numero_compte: item.accountNumber,
      intitule: item.accountName,
      total_debit: item.totalDebit,
      total_credit: item.totalCredit,
      solde: item.solde,
      type_solde: item.type
    }));

    exportToCSV(exportData, `balance-${dateRange.start}-${dateRange.end}.csv`);
  }
);
