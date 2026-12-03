import { createAsyncThunk } from "@reduxjs/toolkit";
import axios from "axios";
import {
  JournalEntry,
  DateRange,
  TransactionLine,
  type EntryPayload,
} from "../../../types/accounting";
import { exportToCSV } from "../../../utils/calculations";
import api, { apiErrorMessage } from "../../../api";

// Endpoints API
const ENTRIES_ENDPOINT = "/entries/";

// Forme renvoyée par l'API Django : snake_case et camelCase cohabitent selon
// l'endpoint, et le compte d'une ligne est soit un objet, soit son identifiant.
interface ApiAccountRef {
  id?: string | number;
  numero?: string;
  intitule?: string;
}

interface ApiEntryLine {
  id?: string | number;
  account?: string | number | ApiAccountRef | null;
  account_detail?: ApiAccountRef | null;
  accountId?: string | number | null;
  accountNumber?: string;
  accountName?: string;
  debit?: number | string | null;
  credit?: number | string | null;
  calculated_amount?: number | string | null;
  calculatedAmount?: number | string | null;
  percentage?: number | string | null;
  percent?: number | string | null;
  nature?: string | null;
  allocations?: TransactionLine["allocations"];
}

interface ApiEntry {
  id?: string | number;
  date: string;
  reference?: string | null;
  numero_ecriture?: string;
  numeroEcriture?: string;
  numero?: string;
  libelle?: string;
  label?: string;
  nature?: string | null;
  lines?: ApiEntryLine[];
  created_at?: string;
  createdAt?: string;
  updated_at?: string;
  updatedAt?: string;
}

// Utility: map API entry -> frontend JournalEntry shape
export const normalizeApiEntry = (apiEntry: ApiEntry): JournalEntry => {
  // Ensure id is string
  const id =
    apiEntry.id !== undefined ? String(apiEntry.id) : `entry-${Date.now()}`;

  // Map lines
  const lines = (apiEntry.lines || []).map((line, idx) => {
    // account may be nested object or an id
    const inlineAccount =
      typeof line.account === "object" ? line.account : null;
    const accountObj = line.account_detail || inlineAccount;
    const rawAccountId = accountObj?.id ?? line.account ?? line.accountId ?? "";
    const accountNumber = accountObj?.numero || line.accountNumber || "";
    const accountName = accountObj?.intitule || line.accountName || "";

    return {
      id: line.id !== undefined ? String(line.id) : `line-${id}-${idx}`,
      accountId: String(rawAccountId),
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
      nature: line.nature || undefined,
      allocations: line.allocations || [],
    };
  });

  const normalized: JournalEntry = {
    id,
    date: apiEntry.date,
    reference: apiEntry.reference || undefined,
    numeroEcriture:
      apiEntry.numero_ecriture ||
      apiEntry.numeroEcriture ||
      apiEntry.numero ||
      "",
    libelle: apiEntry.libelle || apiEntry.label || "",
    nature: apiEntry.nature || undefined,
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
      const response = await api.get<ApiEntry[] | { results?: ApiEntry[] }>(ENTRIES_ENDPOINT);
      if (process.env.NODE_ENV === "development") {
        console.log("[API] GET Entries Response:", response.data);
      }
      // Normalize array response to frontend shape
      const data = response.data ?? [];
      if (Array.isArray(data)) return data.map(normalizeApiEntry);
      // sometimes the API might return an object with results
      if (Array.isArray(data.results))
        return data.results.map(normalizeApiEntry);
      return [];
    } catch (error) {
      return rejectWithValue(
        apiErrorMessage(error, "Impossible de charger les écritures depuis l'API")
      );
    }
  }
);

export const createEntry = createAsyncThunk(
  "journal/createEntry",
  async (entryData: EntryPayload, { rejectWithValue }) => {
    try {
      console.log("[API] 📤 Données envoyées:", entryData);

      const response = await api.post<ApiEntry>(ENTRIES_ENDPOINT, entryData);

      console.log("[API] ✅ Réponse reçue:", response.data);
      return normalizeApiEntry(response.data);

    } catch (error) {
      const errorMsg = apiErrorMessage(error, "Erreur lors de la création de l'écriture");

      console.error("[API] ❌ ERREUR:", {
        status: axios.isAxiosError(error) ? error.response?.status : undefined,
        message: errorMsg,
        data: axios.isAxiosError(error) ? error.response?.data : undefined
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
    { id, data }: { id: string; data: EntryPayload },
    { rejectWithValue }
  ) => {
    try {
      if (process.env.NODE_ENV === "development") {
        console.log(`[API] PUT Entry ${id} Data:`, data);
      }
      const response = await api.put<ApiEntry>(`${ENTRIES_ENDPOINT}${id}/`, data);
      return normalizeApiEntry(response.data);
    } catch (error) {
      return rejectWithValue(
        apiErrorMessage(error, "Erreur lors de la mise à jour de l'écriture")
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
    } catch (error) {
      return rejectWithValue(
        apiErrorMessage(error, "Erreur lors de la suppression de l'écriture")
      );
    }
  }
);

export const importEntries = createAsyncThunk(
  "journal/importEntries",
  async (entries: EntryPayload[], { rejectWithValue }) => {
    try {
      const createdEntries: JournalEntry[] = [];
      let errorCount = 0;

      // Importer chaque écriture via l'API
      for (const entry of entries) {
        try {
          console.log("[IMPORT] Création d'écriture:", entry);
          const response = await api.post<ApiEntry>(ENTRIES_ENDPOINT, entry);
          createdEntries.push(normalizeApiEntry(response.data));
        } catch (error) {
          errorCount++;
          console.warn(
            "[IMPORT] Erreur lors de la création d'une écriture:",
            error instanceof Error ? error.message : String(error)
          );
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
    } catch (error) {
      const errorMsg =
        error instanceof Error && error.message
          ? error.message
          : "Erreur lors de l'importation des écritures";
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
