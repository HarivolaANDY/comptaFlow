// Point central pour configurer Axios
import axios from 'axios';

// URL de l'API Django.
// Surchargeable via la variable d'environnement VITE_API_URL (ex. en production),
// sinon valeur par défaut du poste de développement.
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Message lisible pour un echec d'appel API (detail DRF, message generique
// du serveur, ou serveur injoignable).
export const apiErrorMessage = (error: any, fallback: string): string => {
  const data = error?.response?.data;
  if (typeof data === 'string' && data.trim()) return data;

  const message = data?.message || data?.detail;
  if (message) return message;

  if (error?.message === 'Network Error') return `${fallback} (serveur injoignable)`;
  return error?.message || fallback;
};

export default api;
