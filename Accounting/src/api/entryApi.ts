// Service Axios pour les écritures comptables (JournalEntry)
// Envoi et récupération des écritures via l'API Django
import api from './index';

// Crée une nouvelle écriture avec ses lignes
export const createEntry = async (entryData: any) => {
  // Envoi du formulaire Entry au backend Django
  const response = await api.post('/entries/', entryData);
  return response.data;
};

// Récupère la liste des écritures
export const fetchEntries = async () => {
  const response = await api.get('/entries/');
  return response.data;
};
