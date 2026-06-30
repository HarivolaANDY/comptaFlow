import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout/Layout';
import Journal from './pages/Journal/Journal';
import GrandLivre from './pages/GrandLivre/GrandLivre';
import Balance from './pages/Balance/Balance';
import PCG from './pages/PCG/PCG';
import Bilan from './pages/Bilan/Bilan';
import CreanceLayout from './pages/Creance/CreanceLayout';
import ClientsSection from './pages/Creance/ClientsSection';
import InvoicesSection from './pages/Creance/InvoicesSection';
import PaidInvoicesSection from './pages/Creance/PaidInvoicesSection';
import ChatbotButton from './components/ChatbotButton';/*Nouvel import: le bouton du chatbot */
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

export default function App() {
  return (
    <>
      <Router>
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<Navigate to="/journal" replace />} />
            <Route path="journal" element={<Journal />} />
            <Route path="grand-livre" element={<GrandLivre />} />
            <Route path="balance" element={<Balance />} />
            <Route path="pcg" element={<PCG />} />
            <Route path="bilan" element={<Bilan />} />
            <Route path="creance" element={<CreanceLayout />}>
              <Route index element={<Navigate to="/creance/clients" replace />} />
              <Route path="clients" element={<ClientsSection />} />
              <Route path="factures" element={<InvoicesSection />} />
              <Route path="factures-payees" element={<PaidInvoicesSection />} />
            </Route>
          </Route>
        </Routes>
      </Router>

      {/* CHATBOT ICI */}
      <ChatbotButton />
      
      {/* Toast Notifications */}
      <ToastContainer
        position="bottom-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="dark"
      />
    </>
  );
}