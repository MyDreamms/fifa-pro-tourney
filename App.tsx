import React, { useEffect, useState } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { TournamentDetail } from './pages/TournamentDetail';
import { Profile } from './pages/Profile';
import { History } from './pages/History';
import { TeamManager } from './pages/TeamManager';
import { authService } from './services/mockBackend';

const App = () => {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Attempt to restore session on app load
    const init = async () => {
      await authService.restoreSession();
      setLoading(false);
    };
    init();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-fifa-dark flex flex-col items-center justify-center">
         <div className="w-16 h-16 border-4 border-fifa-accent border-t-transparent rounded-full animate-spin mb-4 shadow-[0_0_15px_rgba(56,189,248,0.5)]"></div>
         <h1 className="text-2xl font-display font-bold text-white tracking-widest animate-pulse">FIFA TOURNAMENT</h1>
         <p className="text-gray-500 text-sm mt-2">Veriler Yükleniyor...</p>
      </div>
    );
  }

  return (
    <HashRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Login />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/tournament/:id" element={<TournamentDetail />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/history" element={<History />} />
          <Route path="/teams" element={<TeamManager />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </Layout>
    </HashRouter>
  );
};

export default App;