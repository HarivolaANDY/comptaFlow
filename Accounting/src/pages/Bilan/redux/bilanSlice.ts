import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { DateRange } from '../../../types/accounting';

interface BilanState {
  showFilters: boolean;
  viewMode: 'resultat' | 'bilan';
  dateRange: DateRange;
  loading: boolean;
  error: string | null;
}

const currentYear = new Date().getFullYear();

const initialState: BilanState = {
  showFilters: false,
  viewMode: 'resultat',
  dateRange: {
    start: '2025-01-01',
    end: `${currentYear}-12-31`
  },
  loading: false,
  error: null
};

const bilanSlice = createSlice({
  name: 'bilan',
  initialState,
  reducers: {
    setShowFilters: (state, action: PayloadAction<boolean>) => {
      state.showFilters = action.payload;
    },
    setViewMode: (state, action: PayloadAction<'resultat' | 'bilan'>) => {
      state.viewMode = action.payload;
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
  setShowFilters, 
  setViewMode, 
  setDateRange, 
  clearError 
} = bilanSlice.actions;

export default bilanSlice.reducer;