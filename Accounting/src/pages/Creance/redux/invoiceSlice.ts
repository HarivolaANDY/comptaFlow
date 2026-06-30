import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Invoice } from '../../../types/accounting';
import type { RootState } from '../../../store';
import {
  fetchInvoices,
  createInvoice,
  updateInvoice,
  payInvoice,
  deleteInvoice,
} from './invoiceAsyncThunk';

interface InvoiceFilters {
  clientId: string;
  status: string;
  dateStart: string;
  dateEnd: string;
}

interface InvoiceState {
  invoices: Invoice[];
  showModal: boolean;
  editingInvoice: Invoice | null;
  filters: InvoiceFilters;
  loading: boolean;
  error: string | null;
}

const now = new Date();
const currentYear = now.getFullYear();

const initialState: InvoiceState = {
  invoices: [],
  showModal: false,
  editingInvoice: null,
  filters: {
    clientId: '',
    status: '',
    dateStart: `${currentYear}-01-01`,
    dateEnd: `${currentYear}-12-31`,
  },
  loading: false,
  error: null,
};

const invoiceSlice = createSlice({
  name: 'invoices',
  initialState,
  reducers: {
    setShowInvoiceModal: (state, action: PayloadAction<boolean>) => {
      state.showModal = action.payload;
    },
    setEditingInvoice: (state, action: PayloadAction<Invoice | null>) => {
      state.editingInvoice = action.payload;
    },
    setInvoiceFilters: (state, action: PayloadAction<Partial<InvoiceFilters>>) => {
      state.filters = { ...state.filters, ...action.payload };
    },
    resetInvoiceFilters: (state) => {
      state.filters = initialState.filters;
    },
    clearInvoiceError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchInvoices.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchInvoices.fulfilled, (state, action) => {
        state.loading = false;
        state.invoices = action.payload;
      })
      .addCase(fetchInvoices.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(createInvoice.fulfilled, (state, action) => {
        state.invoices.push(action.payload);
      })
      .addCase(updateInvoice.fulfilled, (state, action) => {
        const index = state.invoices.findIndex(inv => inv.id === action.payload.id);
        if (index !== -1) {
          state.invoices[index] = action.payload;
        }
      })
      .addCase(payInvoice.fulfilled, (state, action) => {
        const index = state.invoices.findIndex(inv => inv.id === action.payload.id);
        if (index !== -1) {
          state.invoices[index] = action.payload;
        }
      })
      .addCase(deleteInvoice.fulfilled, (state, action) => {
        state.invoices = state.invoices.filter(inv => inv.id !== action.payload);
      });
  },
});

// Selectors
export const selectFilteredInvoices = (state: RootState) => {
  const { invoices, filters } = state.invoices;
  return invoices.filter(inv => {
    if (filters.clientId && inv.clientId !== filters.clientId) return false;
    if (filters.status && inv.status !== filters.status) return false;
    if (filters.dateStart && inv.issueDate < filters.dateStart) return false;
    if (filters.dateEnd && inv.issueDate > filters.dateEnd) return false;
    return true;
  });
};

export const selectUnpaidInvoices = (state: RootState) => {
  return state.invoices.invoices.filter(inv => inv.status === 'Impayé');
};

export const selectPaidInvoices = (state: RootState) => {
  return state.invoices.invoices.filter(inv => inv.status === 'Payée' || inv.status === 'Partiellement payée');
};

export const {
  setShowInvoiceModal,
  setEditingInvoice,
  setInvoiceFilters,
  resetInvoiceFilters,
  clearInvoiceError,
} = invoiceSlice.actions;

export default invoiceSlice.reducer;
