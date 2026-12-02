import { configureStore } from '@reduxjs/toolkit';
import journalReducer from '../pages/Journal/redux/journalSlice';
import grandLivreReducer from '../pages/GrandLivre/redux/grandLivreSlice';
import balanceReducer from '../pages/Balance/redux/balanceSlice';
import pcgReducer from '../pages/PCG/redux/pcgSlice';
import bilanReducer from '../pages/Bilan/redux/bilanSlice';

export const store = configureStore({
  reducer: {
    journal: journalReducer,
    grandLivre: grandLivreReducer,
    balance: balanceReducer,
    pcg: pcgReducer,
    bilan: bilanReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

// Erreur de chargement des données de base, pour les pages qui dépendent à la
// fois des écritures et des comptes.
export const selectDataError = (state: RootState) =>
  state.journal.error ?? state.pcg.error;