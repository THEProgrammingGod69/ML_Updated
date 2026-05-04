// src/main.jsx — Vite entry point
import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import { TradingProvider } from './context/TradingContext';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <TradingProvider>
      <App />
    </TradingProvider>
  </React.StrictMode>
);

// Register service worker in production only
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(err =>
      console.warn('SW registration failed:', err)
    );
  });
}
