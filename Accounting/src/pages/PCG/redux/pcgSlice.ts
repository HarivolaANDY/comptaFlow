import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Account } from '../../../types/accounting';
import { fetchAccounts, createAccount, updateAccount, deleteAccount } from './pcgAsyncThunk';

interface PCGState {
  accounts: Account[];
  showModal: boolean;
  editingAccount: Account | null;
  loading: boolean;
  error: string | null;
}

const initialState: PCGState = {
  accounts: [],
  showModal: false,
  editingAccount: null,
  loading: false,
  error: null
};

const pcgSlice = createSlice({
  name: 'pcg',
  initialState,
  reducers: {
    setShowModal: (state, action: PayloadAction<boolean>) => {
      state.showModal = action.payload;
    },
    setEditingAccount: (state, action: PayloadAction<Account | null>) => {
      state.editingAccount = action.payload;
    },
    clearError: (state) => {
      state.error = null;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAccounts.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchAccounts.fulfilled, (state, action) => {
        state.loading = false;
        state.accounts = action.payload;
      })
      .addCase(fetchAccounts.rejected, (state, action) => {
        state.loading = false;
        state.error =
          (action.payload as string) || action.error.message || 'Erreur lors du chargement du plan comptable';
      })
      .addCase(createAccount.fulfilled, (state, action) => {
        state.accounts.push(action.payload);
      })
      .addCase(updateAccount.fulfilled, (state, action) => {
        const index = state.accounts.findIndex(account => account.id === action.payload.id);
        if (index !== -1) {
          state.accounts[index] = action.payload;
        }
      })
      .addCase(deleteAccount.fulfilled, (state, action) => {
        state.accounts = state.accounts.filter(account => account.id !== action.payload);
      });
  }
});

export const { setShowModal, setEditingAccount, clearError } = pcgSlice.actions;
export default pcgSlice.reducer;