import { createAsyncThunk } from "@reduxjs/toolkit";
import { Client } from "../../../types/accounting";
import api from "../../../api";

const CLIENTS_ENDPOINT = "/clients/";

const CLIENTS_STORAGE_KEY = "comptaflow_clients";

const loadFromStorage = (): Client[] => {
  try {
    const data = localStorage.getItem(CLIENTS_STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
};

const saveToStorage = (clients: Client[]) => {
  try {
    localStorage.setItem(CLIENTS_STORAGE_KEY, JSON.stringify(clients));
  } catch (e) {
    console.error("Error saving clients to localStorage:", e);
  }
};

const normalizeClient = (data: any): Client => ({
  id: String(data.id || data.pk || `client-${Date.now()}`),
  accountNumber: data.accountNumber || data.account_number || "",
  accountName: data.accountName || data.account_name || "",
  code: data.code || "",
  partnerName: data.partnerName || data.partner_name || "",
  partnerType: data.partnerType || data.partner_type || "Client",
  email: data.email || "",
  phone: data.phone || "",
  address: data.address || "",
  fiscalId: data.fiscalId || data.fiscal_id || "",
  status: data.status || "Actif",
  createdAt: data.createdAt || data.created_at || new Date().toISOString(),
  updatedAt: data.updatedAt || data.updated_at || new Date().toISOString(),
});

export const fetchClients = createAsyncThunk(
  "creance/fetchClients",
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get(CLIENTS_ENDPOINT);
      const data = response.data || [];
      if (Array.isArray(data)) {
        const normalized = data.map(normalizeClient);
        saveToStorage(normalized);
        return normalized;
      }
      if (data.results && Array.isArray(data.results)) {
        const normalized = data.results.map(normalizeClient);
        saveToStorage(normalized);
        return normalized;
      }
      throw new Error("Format de réponse inattendu");
    } catch (error: any) {
      console.warn("[API] Fallback localStorage pour les clients", error?.message || error);
      return loadFromStorage();
    }
  }
);

export const createClient = createAsyncThunk(
  "creance/createClient",
  async (clientData: Omit<Client, "id" | "createdAt" | "updatedAt">, { rejectWithValue }) => {
    try {
      const response = await api.post(CLIENTS_ENDPOINT, clientData);
      return normalizeClient(response.data);
    } catch (error: any) {
      // Fallback: create locally
      const newClient: Client = {
        ...clientData,
        id: `client-${Date.now()}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const clients = loadFromStorage();
      clients.push(newClient);
      saveToStorage(clients);
      return newClient;
    }
  }
);

export const updateClient = createAsyncThunk(
  "creance/updateClient",
  async ({ id, data }: { id: string; data: Partial<Client> }, { rejectWithValue }) => {
    try {
      const response = await api.put(`${CLIENTS_ENDPOINT}${id}/`, data);
      return normalizeClient(response.data);
    } catch (error: any) {
      // Fallback: update locally
      const clients = loadFromStorage();
      const index = clients.findIndex(c => c.id === id);
      if (index !== -1) {
        clients[index] = { ...clients[index], ...data, updatedAt: new Date().toISOString() };
        saveToStorage(clients);
        return clients[index];
      }
      return rejectWithValue("Client non trouvé");
    }
  }
);

export const deleteClient = createAsyncThunk(
  "creance/deleteClient",
  async (id: string, { rejectWithValue }) => {
    try {
      await api.delete(`${CLIENTS_ENDPOINT}${id}/`);
      return id;
    } catch (error: any) {
      // Fallback: delete locally
      const clients = loadFromStorage();
      const filtered = clients.filter(c => c.id !== id);
      saveToStorage(filtered);
      return id;
    }
  }
);
