import { createAsyncThunk } from "@reduxjs/toolkit";
import { Account } from "../../../types/accounting";
import api from "../../../api";
import accountsData from '../../../data/accounts.json';

// const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const fetchAccounts = createAsyncThunk(
  "pcg/fetchAccounts",
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get<Account[]>("/accounts/");
      if (response?.data) {
        // Normalize account data from API
        const normalizedAccounts = response.data.map((account) => ({
          id: String(account.id),
          numero: account.numero,
          intitule: account.intitule,
          type: account.type,
          classe: account.classe,
          soldeInitial: Number(account.soldeInitial),
          createdAt: account.createdAt || new Date().toISOString(),
          updatedAt: account.updatedAt || new Date().toISOString(),
        }));
        return normalizedAccounts;
      }
      return rejectWithValue("Aucun compte reçu de l'API");
    } catch (error: any) {
      console.warn("[API] Utilisation des données de secours du plan comptable", error?.message || error);
      return (accountsData as Account[]).map((account) => ({
        id: String(account.id),
        numero: account.numero,
        intitule: account.intitule,
        type: account.type,
        classe: account.classe,
        nature: account.nature,
        soldeInitial: Number(account.soldeInitial),
        createdAt: account.createdAt || new Date().toISOString(),
        updatedAt: account.updatedAt || new Date().toISOString(),
      }));
    }
  }
);

export const createAccount = createAsyncThunk(
  "pcg/createAccount",
  async (
    accountData: Omit<Account, "id" | "createdAt" | "updatedAt">,
    { rejectWithValue }
  ) => {
    try {
      // Send create request to backend
      const response = await api.post<Account>('/accounts/', accountData);
      if (response?.data) {
        const acc = response.data;
        const normalized: Account = {
          id: String(acc.id),
          numero: acc.numero,
          intitule: acc.intitule,
          type: acc.type,
          classe: acc.classe,
          soldeInitial: Number(acc.soldeInitial),
          nature: acc.nature,
          createdAt: acc.createdAt || new Date().toISOString(),
          updatedAt: acc.updatedAt || new Date().toISOString(),
        };
        return normalized;
      }
      return rejectWithValue('Aucune réponse du serveur lors de la création du compte');
    } catch (err) {
      const error = err as any;
      return rejectWithValue(error?.response?.data?.message || "Erreur lors de la création du compte");
    }
  }
);

export const updateAccount = createAsyncThunk(
  "pcg/updateAccount",
  async (
    { id, data }: { id: string; data: Partial<Account> },
    { rejectWithValue }
  ) => {
  try {
    // Send full update (PUT) to backend. Some backends expect full object on PUT.
    // Ensure numeric id in the URL to match backend routing.
    const numericId = Number(id);
    const response = await api.put<Account>(`/accounts/${numericId}/`, data);
      if (response?.data) {
        const acc = response.data;
        const normalized: Account = {
          id: String(acc.id),
          numero: acc.numero,
          intitule: acc.intitule,
          type: acc.type,
          classe: acc.classe,
          soldeInitial: Number(acc.soldeInitial),
          nature: acc.nature,
          createdAt: acc.createdAt || new Date().toISOString(),
          updatedAt: acc.updatedAt || new Date().toISOString(),
        };
        return normalized;
      }
      return rejectWithValue('Aucune réponse du serveur lors de la mise à jour du compte');
    } catch (err) {
      const error = err as any;
      return rejectWithValue(error?.response?.data?.message || "Erreur lors de la mise à jour du compte");
    }
  }
);

export const deleteAccount = createAsyncThunk(
  "pcg/deleteAccount",
  async (id: string, { rejectWithValue }) => {
    try {
      // Send delete request to backend
      await api.delete(`/accounts/${id}/`);
      return id;
    } catch (err) {
      const error = err as any;
      return rejectWithValue(error?.response?.data?.message || "Erreur lors de la suppression du compte");
    }
  }
);

export const deleteAccounts = createAsyncThunk(
  "pcg/deleteAccounts",
  async (options: { ids?: string[], all?: boolean }, { rejectWithValue }) => {
    try {
      await api.delete('/accounts/', { data: options });
      return options;
    } catch (err) {
      const error = err as any;
      return rejectWithValue(error?.response?.data?.message || "Erreur lors de la suppression des comptes");
    }
  }
);

export const importPcgFromPdf = createAsyncThunk(
  'pcg/importFromPdf',
  async (formData: FormData, { rejectWithValue }) => {
    try {
      const response = await api.post('/accounts/import_pcg/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return response.data;
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.detail || "Erreur import PDF");
    }
  }
);
