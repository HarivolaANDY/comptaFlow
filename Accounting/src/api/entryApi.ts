// Service Axios pour les écritures comptables (JournalEntry)
// Envoi et récupération des écritures via l'API Django
import axios from 'axios';

const API_BASE_URL = 'http://localhost:8000/api';

// Crée une nouvelle écriture avec ses lignes
export const createEntry = async (entryData) => {
  // Envoi du formulaire Entry au backend Django
  const response = await axios.post(`${API_BASE_URL}/entries/`, entryData);
  return response.data;
};

// Récupère la liste des écritures
export const fetchEntries = async () => {
  const response = await axios.get(`${API_BASE_URL}/entries/`);
  return response.data;
};
