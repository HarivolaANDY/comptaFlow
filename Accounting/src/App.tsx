import type { ReactNode } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { useAuth } from './auth/useAuth';
import Layout from './components/Layout/Layout';
import Journal from './pages/Journal/Journal';
import GrandLivre from './pages/GrandLivre/GrandLivre';
import Balance from './pages/Balance/Balance';
import PCG from './pages/PCG/PCG';
import Bilan from './pages/Bilan/Bilan';
import Login from './pages/Login/Login';
import ChatbotButton from './components/chatbotbutton';/*Nouvel import: le bouton du chatbot */

// Les pages comptables exigent une session : sans jeton validé, retour au login.
function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="min-h-screen bg-gray-900 p-8 text-gray-300">Chargement…</div>;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <Router>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/"
            element={
              <RequireAuth>
                <Layout />
              </RequireAuth>
            }
          >
            <Route index element={<Navigate to="/journal" replace />} />
            <Route path="journal" element={<Journal />} />
            <Route path="grand-livre" element={<GrandLivre />} />
            <Route path="balance" element={<Balance />} />
            <Route path="pcg" element={<PCG />} />
            <Route path="bilan" element={<Bilan />} />
          </Route>
        </Routes>

        {/* CHATBOT ICI */}
        <ChatbotButton />
      </AuthProvider>
    </Router>
  );
}
