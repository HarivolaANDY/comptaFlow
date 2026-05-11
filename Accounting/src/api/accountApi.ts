// Service Axios pour les comptes comptables
// Envoi et récupération des comptes via l'API Django
import axios from 'axios';

const API_BASE_URL = 'http://localhost:8000/api';

// Crée un nouveau compte
export const createAccount = async (accountData) => {
  // Envoi du formulaire Account au backend Django
  const response = await axios.post(`${API_BASE_URL}/accounts/`, accountData);
  return response.data;
};

// Récupère la liste des comptes
export const fetchAccounts = async () => {
  const response = await axios.get(`${API_BASE_URL}/accounts/`);
  return response.data;
};
