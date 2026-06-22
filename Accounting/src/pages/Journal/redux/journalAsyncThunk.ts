import { createAsyncThunk } from "@reduxjs/toolkit";
import { JournalEntry, DateRange } from "../../../types/accounting";
import { exportToCSV, exportToJSON } from "../../../utils/calculations";
import api from "../../../api";
import journalData from '../../../data/journal.json';

// Endpoints API
const ENTRIES_ENDPOINT = "/entries/";

// Utility: map API entry -> frontend JournalEntry shape
export const normalizeApiEntry = (apiEntry: any): JournalEntry => {
  // Ensure id is string
  const id =
    apiEntry.id !== undefined ? String(apiEntry.id) : `entry-${Date.now()}`;

  // Map lines
  const lines = (apiEntry.lines || []).map((line: any, idx: number) => {
    // account may be nested object or an id
    const accountObj = line.account || line.account_detail || null;
    const accountId = accountObj?.id
      ? String(accountObj.id)
      : line.account || line.accountId || "";
    const accountNumber =
      accountObj?.numero || accountObj?.numero || line.accountNumber || "";
    const accountName =
      accountObj?.intitule || accountObj?.intitule || line.accountName || "";

    return {
      id: line.id !== undefined ? String(line.id) : `line-${id}-${idx}`,
      accountId: String(accountId),
      accountNumber: accountNumber || "",
      accountName: accountName || "",
      debit: line.debit !== undefined ? Number(line.debit) : undefined,
      credit: line.credit !== undefined ? Number(line.credit) : undefined,
      calculatedAmount:
        line.calculated_amount !== undefined
          ? Number(line.calculated_amount)
          : line.calculatedAmount !== undefined
          ? Number(line.calculatedAmount)
          : 0,
      percentage:
        line.percentage !== undefined
          ? Number(line.percentage)
          : line.percent !== undefined
          ? Number(line.percent)
          : 0,
      nature: line.nature || null,
      allocations: line.allocations || [],
    };
  });

  const normalized: JournalEntry = {
    id,
    date: apiEntry.date,
    reference: apiEntry.reference || null,
    numeroEcriture:
      apiEntry.numero_ecriture ||
      apiEntry.numeroEcriture ||
      apiEntry.numeroEcriture ||
      apiEntry.numero ||
      "",
    libelle: apiEntry.libelle || apiEntry.label || "",
    nature: apiEntry.nature || null,
    lines,
    createdAt: apiEntry.created_at || apiEntry.createdAt || "",
    updatedAt: apiEntry.updated_at || apiEntry.updatedAt || "",
  };

  return normalized;
};

export const fetchEntries = createAsyncThunk(
  "journal/fetchEntries",
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get(ENTRIES_ENDPOINT);
      if (process.env.NODE_ENV === "development") {
        console.log("[API] GET Entries Response:", response.data);
      }
      // Normalize array response to frontend shape
      const data = response.data || [];
      if (Array.isArray(data)) return data.map(normalizeApiEntry);
      // sometimes the API might return an object with results
      if (data.results && Array.isArray(data.results))
        return data.results.map(normalizeApiEntry);
      return [] as JournalEntry[];
    } catch (error: any) {
      console.warn("[API] Utilisation des données de secours du journal", error?.message || error);
      return (journalData as any[]).map(normalizeApiEntry);
    }
  }
);

export const createEntry = createAsyncThunk(
  "journal/createEntry",
  async (
    entryData: Omit<JournalEntry, "id" | "createdAt" | "updatedAt">,
    { rejectWithValue }
  ) => {
    try {
      console.log("[API] 📤 Données envoyées:", entryData);
      
      const response = await api.post(ENTRIES_ENDPOINT, entryData);
      
      console.log("[API] ✅ Réponse reçue:", response.data);
      return normalizeApiEntry(response.data);
      
    } catch (error: any) {
      const errorMsg = error.response?.data?.message || error.message || "Erreur inconnue";
      
      console.error("[API] ❌ ERREUR:", {
        status: error.response?.status,
        message: errorMsg,
        data: error.response?.data
      });
      
      // Affiche une alerte avec l'erreur
      alert(`❌ ERREUR:\n${errorMsg}`);
      
      return rejectWithValue(errorMsg);
    }
  }
);

export const updateEntry = createAsyncThunk(
  "journal/updateEntry",
  async (
    { id, data }: { id: string; data: Partial<JournalEntry> },
    { rejectWithValue }
  ) => {
    try {
      if (process.env.NODE_ENV === "development") {
        console.log(`[API] PUT Entry ${id} Data:`, data);
      }
      const response = await api.put(`${ENTRIES_ENDPOINT}${id}/`, data);
      return normalizeApiEntry(response.data);
    } catch (error: any) {
      return rejectWithValue(
        error.response?.data?.message ||
          "Erreur lors de la mise à jour de l'écriture"
      );
    }
  }
);

export const deleteEntry = createAsyncThunk(
  "journal/deleteEntry",
  async (id: string, { rejectWithValue }) => {
    try {
      if (process.env.NODE_ENV === "development") {
        console.log(`[API] DELETE Entry ${id}`);
      }
      await api.delete(`${ENTRIES_ENDPOINT}${id}/`);
      return id;
    } catch (error: any) {
      return rejectWithValue(
        error.response?.data?.message ||
          "Erreur lors de la suppression de l'écriture"
      );
    }
  }
);

export const importEntries = createAsyncThunk(
  "journal/importEntries",
  async (entries: any[], { rejectWithValue }) => {
    try {
      if (!Array.isArray(entries)) {
        throw new Error("Les données doivent être un tableau d'écritures");
      }

      const createdEntries: JournalEntry[] = [];
      let errorCount = 0;

      // Importer chaque écriture via l'API
      for (const entry of entries) {
        try {
          console.log("[IMPORT] Création d'écriture:", entry);
          const response = await api.post(ENTRIES_ENDPOINT, entry);
          createdEntries.push(normalizeApiEntry(response.data));
        } catch (error: any) {
          errorCount++;
          console.warn("[IMPORT] Erreur lors de la création d'une écriture:", error?.message);
        }
      }

      if (errorCount > 0) {
        console.warn(`[IMPORT] ${errorCount} écriture(s) n'ont pas pu être importée(s)`);
      }

      if (createdEntries.length === 0) {
        return rejectWithValue("Aucune écriture n'a pu être importée");
      }

      console.log(`[IMPORT] ✅ ${createdEntries.length} écriture(s) importée(s) avec succès`);
      return createdEntries;
    } catch (error: any) {
      const errorMsg = error.message || "Erreur lors de l'importation des écritures";
      console.error("[IMPORT] ❌ Erreur:", errorMsg);
      return rejectWithValue(errorMsg);
    }
  }
);

export const exportEntries = createAsyncThunk(
  "journal/exportEntries",
  async ({
    entries,
    dateRange,
  }: {
    entries: JournalEntry[];
    dateRange: DateRange;
  }) => {
    const exportData = entries.flatMap((entry) =>
      entry.lines.map((line) => ({
        date: new Date(entry.date).toLocaleDateString("fr-FR"),
        reference: entry.reference || "",
        numero_ecriture: entry.numeroEcriture || "",
        libelle: entry.libelle,
        nature: entry.nature || "",
        compte: line.accountNumber,
        nom_compte: line.accountName,
        debit: line.debit || 0,
        credit: line.credit || 0,
      }))
    );

    const filename = `journal-${dateRange.start}-${dateRange.end}`;
    exportToCSV(exportData, `${filename}.csv`);
  }
);
