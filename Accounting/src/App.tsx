import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout/Layout';
import Journal from './pages/Journal/Journal';
import GrandLivre from './pages/GrandLivre/GrandLivre';
import Balance from './pages/Balance/Balance';
import PCG from './pages/PCG/PCG';
import Bilan from './pages/Bilan/Bilan';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Navigate to="/journal" replace />} />
          <Route path="/journal" element={<Journal />} />
          <Route path="/grand-livre" element={<GrandLivre />} />
          <Route path="/balance" element={<Balance />} />
          <Route path="/pcg" element={<PCG />} />
          <Route path="/bilan" element={<Bilan />} />
        </Route>
      </Routes>
    </Router>
  );
}

export default App;