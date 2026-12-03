// Service Axios pour les écritures comptables (JournalEntry)
// Envoi et récupération des écritures via l'API Django
import api from './index';
import type { EntryPayload, JournalEntry } from '../types/accounting';

// Crée une nouvelle écriture avec ses lignes
export const createEntry = async (entryData: EntryPayload): Promise<JournalEntry> => {
  // Envoi du formulaire Entry au backend Django
  const response = await api.post<JournalEntry>('/entries/', entryData);
  return response.data;
};

// Récupère la liste des écritures
export const fetchEntries = async (): Promise<JournalEntry[]> => {
  const response = await api.get<JournalEntry[]>('/entries/');
  return response.data;
};
