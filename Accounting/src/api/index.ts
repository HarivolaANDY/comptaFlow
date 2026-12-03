// Point central pour configurer Axios
import axios from 'axios';
import { clearTokens, getAccessToken } from '../auth/token';

// URL de l'API Django.
// Surchargeable via la variable d'environnement VITE_API_URL (ex. en production),
// sinon valeur par défaut du poste de développement.
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  // Le backend peut aussi s'authentifier par le cookie HttpOnly « access ».
  withCredentials: true,
});

// Chaque requête porte le jeton d'accès : l'API comptable répond 401 sans lui.
api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Session expirée ou jeton refusé : on purge les jetons et on renvoie vers
    // la page de connexion. Seul le 401 du login est une erreur de saisie
    // (mot de passe faux) et ne doit pas être traité comme une session perdue.
    const status = error?.response?.status;
    const url: string = error?.config?.url || '';
    if (status === 401 && !url.includes('/auth/login/')) {
      clearTokens();
      if (window.location.pathname !== '/login') {
        window.location.assign('/login');
      }
    }
    return Promise.reject(error);
  },
);

// Message lisible pour un échec d'appel API : détail DRF, message du serveur,
// ou serveur injoignable quand la requête n'a pas abouti.
export const apiErrorMessage = (error: unknown, fallback: string): string => {
  if (!axios.isAxiosError(error)) {
    return error instanceof Error && error.message ? error.message : fallback;
  }

  const data = error.response?.data;
  const body =
    typeof data === 'object' && data !== null
      ? (data as { message?: string; detail?: string })
      : undefined;
  const message = (typeof data === 'string' ? data : '') || body?.message || body?.detail;
  if (message) return message;

  if (!error.response) return `${fallback} (serveur injoignable)`;
  return error.message || fallback;
};

export default api;
