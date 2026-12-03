import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { login as loginRequest, logout as logoutRequest, me, type AuthUser } from '../api/authApi';
import { getAccessToken } from './token';
import { AuthContext } from './context';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(() => getAccessToken() !== null);

  // Au chargement, un jeton stocké est revalidé : une session expirée renvoie
  // vers le login au lieu de laisser les pages échouer en 401.
  useEffect(() => {
    if (!getAccessToken()) return;

    let active = true;
    me()
      .then((current) => {
        if (active) setUser(current);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const current = await loginRequest(email, password);
    setUser(current);
  }, []);

  const logout = useCallback(async () => {
    await logoutRequest();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, logout }),
    [user, loading, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
