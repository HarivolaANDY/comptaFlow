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

// Message lisible pour un échec d'appel API : détail DRF, message du serveur,
// ou serveur injoignable quand la requête n'a pas abouti.
export const apiErrorMessage = (error: any, fallback: string): string => {
  const data = error?.response?.data;
  const message = (typeof data === 'string' ? data : '') || data?.message || data?.detail;
  if (message) return message;

  if (!error?.response) return `${fallback} (serveur injoignable)`;
  return error?.message || fallback;
};

export default api;
