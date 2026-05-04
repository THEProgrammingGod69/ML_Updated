// src/App.jsx
// Main application file with routing and global search modal.

import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { Toaster } from 'react-hot-toast';

import ProtectedRoute from './components/layout/ProtectedRoute';
import PublicRoute from './components/layout/PublicRoute';
import GlobalSearch from './components/GlobalSearch';

import LandingPage   from './pages/LandingPage';
import LoginPage     from './pages/LoginPage';
import SignupPage    from './pages/SignupPage';
import DashboardPage from './pages/DashboardPage';
import PortfolioPage from './pages/PortfolioPage';
import ScreenerPage  from './pages/ScreenerPage';
import AlertsPage    from './pages/AlertsPage';
import NewsPage      from './pages/NewsPage';
import SettingsPage  from './pages/SettingsPage';
import AnomalyRadar  from './pages/AnomalyRadar';
import MLBacktester  from './pages/MLBacktester';
import PortfolioRisk from './pages/PortfolioRisk';
import SignalArena   from './pages/SignalArena';
import EarningsPredictor from './pages/EarningsPredictor';
import ModelExplainer from './pages/ModelExplainer';
import SmartBuilder   from './pages/SmartBuilder';

export default function App() {
  const [searchOpen, setSearchOpen] = useState(false);

  // Global Cmd+K listener + custom event from Navbar button
  useEffect(() => {
    function handleKey(e) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setSearchOpen(o => !o);
      }
      if (e.key === 'Escape' && searchOpen) {
        setSearchOpen(false);
      }
    }
    function handleOpenSearch() { setSearchOpen(true); }
    window.addEventListener('keydown', handleKey);
    window.addEventListener('tradenova:search', handleOpenSearch);
    return () => {
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('tradenova:search', handleOpenSearch);
    };
  }, [searchOpen]);

  return (
    <BrowserRouter>
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            background:   '#1a1916',
            color:        '#f0ede6',
            border:       '1px solid #2a2925',
            fontSize:     '13px',
            borderRadius: '8px',
          },
          iconTheme: { primary: '#c9973a', secondary: '#0e0d0b' },
        }}
      />

      {/* Global search modal — available on all pages */}
      <GlobalSearch isOpen={searchOpen} onClose={() => setSearchOpen(false)} />

      <AnimatePresence mode="wait">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
          <Route path="/signup" element={<PublicRoute><SignupPage /></PublicRoute>} />

          <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
          <Route path="/portfolio" element={<ProtectedRoute><PortfolioPage /></ProtectedRoute>} />
          <Route path="/screener"  element={<ProtectedRoute><ScreenerPage /></ProtectedRoute>} />
          <Route path="/alerts"    element={<ProtectedRoute><AlertsPage /></ProtectedRoute>} />
          <Route path="/news"      element={<ProtectedRoute><NewsPage /></ProtectedRoute>} />
          <Route path="/settings"  element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
          <Route path="/anomaly"   element={<ProtectedRoute><AnomalyRadar /></ProtectedRoute>} />
          <Route path="/backtest"  element={<ProtectedRoute><MLBacktester /></ProtectedRoute>} />
          <Route path="/risk"      element={<ProtectedRoute><PortfolioRisk /></ProtectedRoute>} />
          <Route path="/arena"     element={<ProtectedRoute><SignalArena /></ProtectedRoute>} />
          <Route path="/earnings"  element={<ProtectedRoute><EarningsPredictor /></ProtectedRoute>} />
          <Route path="/explain"   element={<ProtectedRoute><ModelExplainer /></ProtectedRoute>} />
          <Route path="/builder"   element={<ProtectedRoute><SmartBuilder /></ProtectedRoute>} />
        </Routes>
      </AnimatePresence>
    </BrowserRouter>
  );
}
