// src/components/layout/ProtectedRoute.jsx
// Redirects to /login if user is not authenticated.
// Shows a full-page spinner while auth state resolves.

import React from 'react';
import { Navigate } from 'react-router-dom';
import { useTradingContext } from '../../context/TradingContext';

export default function ProtectedRoute({ children }) {
  const { user, authLoading } = useTradingContext();

  if (authLoading) {
    return (
      <div style={{
        height: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg)',
        flexDirection: 'column',
        gap: 16,
      }}>
        <div style={{
          width: 12,
          height: 12,
          borderRadius: '50%',
          background: 'var(--accent)',
          animation: 'pulse 1.4s ease-in-out infinite',
        }} />
        <span style={{ color: 'var(--t3)', fontSize: 11, letterSpacing: 2, textTransform: 'uppercase' }}>
          Loading
        </span>
      </div>
    );
  }

  // In demo mode (no Supabase configured), allow access without auth
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}
