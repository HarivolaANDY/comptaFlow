// Service Axios pour les comptes comptables
// Envoi et récupération des comptes via l'API Django
import api from './index';

// Crée un nouveau compte
export const createAccount = async (accountData: any) => {
  // Envoi du formulaire Account au backend Django
  const response = await api.post('/accounts/', accountData);
  return response.data;
};

// Récupère la liste des comptes
export const fetchAccounts = async () => {
  const response = await api.get('/accounts/');
  return response.data;
};
