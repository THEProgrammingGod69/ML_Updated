// src/components/layout/PublicRoute.jsx
// If user is already authenticated, redirect to /dashboard.

import React from 'react';
import { Navigate } from 'react-router-dom';
import { useTradingContext } from '../../context/TradingContext';

export default function PublicRoute({ children }) {
  const { user, authLoading } = useTradingContext();

  if (authLoading) {
    return (
      <div style={{
        height: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg)',
      }}>
        <div style={{
          width: 12,
          height: 12,
          borderRadius: '50%',
          background: 'var(--accent)',
          animation: 'pulse 1.4s ease-in-out infinite',
        }} />
      </div>
    );
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
