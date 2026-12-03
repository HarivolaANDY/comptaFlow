// Service Axios pour l'authentification (JWT Simple JWT côté Django)
import api from './index';
import { clearTokens, setTokens } from '../auth/token';

export interface AuthUser {
  id: number;
  email: string;
  name?: string;
  role: 'comptable' | 'admin-comptable';
}

// Ouvre une session : le backend renvoie le jeton d'accès (et pose les cookies
// HttpOnly pour un déploiement same-site).
export const login = async (email: string, password: string): Promise<AuthUser> => {
  const response = await api.post('/auth/login/', { email, password });
  setTokens(response.data.token, response.data.refresh);
  return response.data.user as AuthUser;
};

// Valide le jeton courant et renvoie l'utilisateur associé.
export const me = async (): Promise<AuthUser> => {
  const response = await api.get('/auth/me/');
  return response.data as AuthUser;
};

// Ferme la session côté serveur (suppression des cookies) puis côté client.
export const logout = async () => {
  try {
    await api.post('/auth/logout/');
  } finally {
    clearTokens();
  }
};
