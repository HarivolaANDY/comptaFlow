import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { RootState } from '../../../store';
import { JournalEntry, DateRange } from '../../../types/accounting';
import { fetchEntries, createEntry, updateEntry, deleteEntry, importEntries } from './journalAsyncThunk';

interface JournalState {
  entries: JournalEntry[];
  showModal: boolean;
  showFilters: boolean;
  editingEntry: JournalEntry | null;
  dateRange: DateRange;
  loading: boolean;
  error: string | null;
}

const currentYear = new Date().getFullYear();

const initialState: JournalState = {
  entries: [],
  showModal: false,
  showFilters: false,
  editingEntry: null,
  dateRange: {
    start: '2025-01-01',
    end: `${currentYear}-12-31`
  },
  loading: false,
  error: null
};

const journalSlice = createSlice({
  name: 'journal',
  initialState,
  reducers: {
    setShowModal: (state, action: PayloadAction<boolean>) => {
      state.showModal = action.payload;
    },
    setShowFilters: (state, action: PayloadAction<boolean>) => {
      state.showFilters = action.payload;
    },
    setEditingEntry: (state, action: PayloadAction<JournalEntry | null>) => {
      state.editingEntry = action.payload;
    },
    setDateRange: (state, action: PayloadAction<DateRange>) => {
      state.dateRange = action.payload;
    },
    clearError: (state) => {
      state.error = null;
    },
    addImportedEntries: (state, action: PayloadAction<JournalEntry[]>) => {
      action.payload.forEach(newEntry => {
        if (!state.entries.some(e => e.id === newEntry.id)) {
          state.entries.push(newEntry);
        }
      });
    }
  },
  extraReducers: (builder) => {
    builder
      // Fetch entries
      .addCase(fetchEntries.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchEntries.fulfilled, (state, action) => {
        state.loading = false;
        state.entries = action.payload;
      })
      .addCase(fetchEntries.rejected, (state, action) => {
        state.loading = false;
        state.error =
          (action.payload as string) || action.error.message || 'Erreur lors du chargement des écritures';
      })
      // Create entry
      .addCase(createEntry.fulfilled, (state, action) => {
        state.entries.push(action.payload);
      })
      // Update entry
      .addCase(updateEntry.fulfilled, (state, action) => {
        const index = state.entries.findIndex(entry => entry.id === action.payload.id);
        if (index !== -1) {
          state.entries[index] = action.payload;
        }
      })
      // Delete entry
      .addCase(deleteEntry.fulfilled, (state, action) => {
        state.entries = state.entries.filter(entry => entry.id !== action.payload);
      })
      // Import entries
      .addCase(importEntries.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(importEntries.fulfilled, (state, action) => {
        state.loading = false;
        state.entries.push(...action.payload);
      })
      .addCase(importEntries.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });
  }
});

// Selectors
export const selectFilteredEntries = (state: RootState) => {
  const { entries, dateRange } = state.journal;
  return entries
    .filter(entry => {
      const entryDate = new Date(entry.date);
      const startDate = new Date(dateRange.start);
      const endDate = new Date(dateRange.end);
      return entryDate >= startDate && entryDate <= endDate;
    })
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
};

export const selectTotals = (state: RootState) => {
  const filteredEntries = selectFilteredEntries(state);
  return {
    totalDebit: filteredEntries.reduce((sum, entry) => 
      sum + entry.lines.reduce((lineSum, line) => lineSum + (line.debit || 0), 0), 0
    ),
    totalCredit: filteredEntries.reduce((sum, entry) => 
      sum + entry.lines.reduce((lineSum, line) => lineSum + (line.credit || 0), 0), 0
    )
  };
};

export const { setShowModal, setShowFilters, setEditingEntry, setDateRange, clearError, addImportedEntries } = journalSlice.actions;
export default journalSlice.reducer;