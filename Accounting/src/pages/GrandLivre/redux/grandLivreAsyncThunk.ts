import { createAsyncThunk } from '@reduxjs/toolkit';
import { exportToCSV } from '../../../utils/calculations';
import type { LedgerMovement } from '../../../types/accounting';

export const exportGrandLivre = createAsyncThunk(
  'grandLivre/export',
  async ({ movements, filename }: { movements: LedgerMovement[]; filename: string }) => {
    const exportData = movements.map(movement => ({
      date: new Date(movement.date).toLocaleDateString('fr-FR'),
      numero_ecriture: movement.numeroEcriture,
      libelle: movement.libelle,
      reference: movement.reference || '',
      compte: movement.accountNumber,
      nom_compte: movement.accountName,
      debit: movement.debit || 0,
      credit: movement.credit || 0,
      solde: movement.solde
    }));

    exportToCSV(exportData, filename);
  }
);
