import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Client } from '../../../types/accounting';
import { fetchClients, createClient, updateClient, deleteClient } from './clientAsyncThunk';

interface ClientState {
  clients: Client[];
  showModal: boolean;
  editingClient: Client | null;
  loading: boolean;
  error: string | null;
}

const initialState: ClientState = {
  clients: [],
  showModal: false,
  editingClient: null,
  loading: false,
  error: null,
};

const clientSlice = createSlice({
  name: 'clients',
  initialState,
  reducers: {
    setShowClientModal: (state, action: PayloadAction<boolean>) => {
      state.showModal = action.payload;
    },
    setEditingClient: (state, action: PayloadAction<Client | null>) => {
      state.editingClient = action.payload;
    },
    clearClientError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchClients.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchClients.fulfilled, (state, action) => {
        state.loading = false;
        state.clients = action.payload;
      })
      .addCase(fetchClients.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(createClient.fulfilled, (state, action) => {
        state.clients.push(action.payload);
      })
      .addCase(updateClient.fulfilled, (state, action) => {
        const index = state.clients.findIndex(c => c.id === action.payload.id);
        if (index !== -1) {
          state.clients[index] = action.payload;
        }
      })
      .addCase(deleteClient.fulfilled, (state, action) => {
        state.clients = state.clients.filter(c => c.id !== action.payload);
      });
  },
});

export const { setShowClientModal, setEditingClient, clearClientError } = clientSlice.actions;
export default clientSlice.reducer;
