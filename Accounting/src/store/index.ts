import { configureStore } from '@reduxjs/toolkit';
import journalReducer from '../pages/Journal/redux/journalSlice';
import grandLivreReducer from '../pages/GrandLivre/redux/grandLivreSlice';
import balanceReducer from '../pages/Balance/redux/balanceSlice';
import pcgReducer from '../pages/PCG/redux/pcgSlice';
import bilanReducer from '../pages/Bilan/redux/bilanSlice';
import clientReducer from '../pages/Creance/redux/clientSlice';
import invoiceReducer from '../pages/Creance/redux/invoiceSlice';

export const store = configureStore({
  reducer: {
    journal: journalReducer,
    grandLivre: grandLivreReducer,
    balance: balanceReducer,
    pcg: pcgReducer,
    bilan: bilanReducer,
    clients: clientReducer,
    invoices: invoiceReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;