import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { DateRange } from '../../../types/accounting';

interface GrandLivreState {
  selectedAccountId: string;
  showFilters: boolean;
  searchTerm: string;
  dateRange: DateRange;
  loading: boolean;
  error: string | null;
}

const currentYear = new Date().getFullYear();

const initialState: GrandLivreState = {
  selectedAccountId: 'all',
  showFilters: false,
  searchTerm: '',
  dateRange: {
    start: '2025-01-01',
    end: `${currentYear}-12-31`
  },
  loading: false,
  error: null
};

const grandLivreSlice = createSlice({
  name: 'grandLivre',
  initialState,
  reducers: {
    setSelectedAccountId: (state, action: PayloadAction<string>) => {
      state.selectedAccountId = action.payload;
    },
    setShowFilters: (state, action: PayloadAction<boolean>) => {
      state.showFilters = action.payload;
    },
    setSearchTerm: (state, action: PayloadAction<string>) => {
      state.searchTerm = action.payload;
    },
    setDateRange: (state, action: PayloadAction<DateRange>) => {
      state.dateRange = action.payload;
    },
    clearError: (state) => {
      state.error = null;
    }
  }
});

export const { 
  setSelectedAccountId, 
  setShowFilters, 
  setSearchTerm, 
  setDateRange, 
  clearError 
} = grandLivreSlice.actions;

export default grandLivreSlice.reducer;