import { createAsyncThunk } from "@reduxjs/toolkit";
import { JournalEntry, DateRange } from "../../../types/accounting";
import { exportToCSV } from "../../../utils/calculations";
import api from "../../../api";

// Endpoints API
const ENTRIES_ENDPOINT = "/entries/";

// Utility: map API entry -> frontend JournalEntry shape
const normalizeApiEntry = (apiEntry: any): JournalEntry => {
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
      return rejectWithValue(
        error.response?.data?.message ||
          "Erreur lors du chargement des écritures"
      );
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
<<<<<<< HEAD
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
=======
      if (process.env.NODE_ENV === "development") {
        console.log("[API] POST Entry Data:", entryData);
      }
      const response = await api.post(ENTRIES_ENDPOINT, entryData);
      // Normalize single entry
      return normalizeApiEntry(response.data);
    } catch (error: any) {
      console.error("Error creating entry:", error);
      return rejectWithValue(
        error.response?.data?.message ||
          "Erreur lors de la création de l'écriture"
      );
>>>>>>> autre/main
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
        libelle: entry.libelle,
        compte: line.accountNumber,
        nom_compte: line.accountName,
        debit: line.debit || 0,
        credit: line.credit || 0,
      }))
    );

    exportToCSV(exportData, `journal-${dateRange.start}-${dateRange.end}.csv`);
  }
);
