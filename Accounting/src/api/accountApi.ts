// Service Axios pour les comptes comptables
// Envoi et récupération des comptes via l'API Django
import api from './index';
import type { Account, AccountPayload } from '../types/accounting';

// Crée un nouveau compte
export const createAccount = async (accountData: AccountPayload): Promise<Account> => {
  // Envoi du formulaire Account au backend Django
  const response = await api.post<Account>('/accounts/', accountData);
  return response.data;
};

// Récupère la liste des comptes
export const fetchAccounts = async (): Promise<Account[]> => {
  const response = await api.get<Account[]>('/accounts/');
  return response.data;
};
