// Jetons JWT : conservés dans le navigateur pour être renvoyés en en-tête
// « Authorization: Bearer ». Le backend accepte aussi le cookie HttpOnly posé
// par /api/auth/login/ quand l'application est servie sur la même origine.

const ACCESS_KEY = 'comptaflow.access';
const REFRESH_KEY = 'comptaflow.refresh';

export const getAccessToken = (): string | null => localStorage.getItem(ACCESS_KEY);

export const setTokens = (access: string, refresh?: string) => {
  localStorage.setItem(ACCESS_KEY, access);
  if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
};

export const clearTokens = () => {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
};
