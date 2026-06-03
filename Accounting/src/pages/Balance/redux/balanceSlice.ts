import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { DateRange } from '../../../types/accounting';

interface BalanceState {
  showFilters: boolean;
  showZeroBalance: boolean;
  dateRange: DateRange;
  loading: boolean;
  error: string | null;
}

const currentYear = new Date().getFullYear();

const initialState: BalanceState = {
  showFilters: false,
  showZeroBalance: false,
  dateRange: {
    start: '2025-01-01',
    end: `${currentYear}-12-31`
  },
  loading: false,
  error: null
};

const balanceSlice = createSlice({
  name: 'balance',
  initialState,
  reducers: {
    setShowFilters: (state, action: PayloadAction<boolean>) => {
      state.showFilters = action.payload;
    },
    setShowZeroBalance: (state, action: PayloadAction<boolean>) => {
      state.showZeroBalance = action.payload;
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
  setShowZeroBalance, 
  setDateRange, 
  clearError 
} = balanceSlice.actions;

export default balanceSlice.reducer;