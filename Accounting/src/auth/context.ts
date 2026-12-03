import { createContext } from 'react';
import type { AuthUser } from '../api/authApi';

export interface AuthContextValue {
  user: AuthUser | null;
  // Vrai tant que le jeton présent n'a pas été validé par /auth/me/.
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

// Le contexte vit hors du fichier du provider : react-refresh exige qu'un
// module de composant n'exporte que des composants (d'où useAuth.ts à côté).
export const AuthContext = createContext<AuthContextValue | undefined>(undefined);
