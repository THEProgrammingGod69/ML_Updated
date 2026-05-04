// src/components/AlertToast.jsx
// Slides in from the right when an alert:triggered event fires.
// Auto-dismisses after 4 seconds.

import React, { useEffect } from 'react';
import { useTradingContext } from '../context/TradingContext';
import { fmtPrice } from '../utils/formatters';

function Toast({ alert, onDismiss }) {
  useEffect(() => {
    const t = setTimeout(onDismiss, 4000);
    return () => clearTimeout(t);
  }, []);

  return (
    <div
      className="slide-in"
      onClick={onDismiss}
      style={{
        background:   'var(--surf)',
        borderLeft:   '3px solid var(--accent)',
        border:       '1px solid var(--border)',
        borderLeftWidth: 3,
        borderRadius: 8,
        padding:      '12px 14px',
        cursor:       'pointer',
        minWidth:     220,
        userSelect:   'none',
      }}
    >
      <div style={{
        display: 'flex', alignItems: 'center', gap: 7, marginBottom: 5,
      }}>
        <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)' }}>⚡ Alert Triggered</span>
      </div>
      <div style={{ fontSize: 12, color: 'var(--t1)', fontWeight: 600 }}>
        {alert.symbol}
        &nbsp;
        <span style={{ color: alert.alertType === 'above' ? 'var(--green)' : 'var(--red)' }}>
          {alert.alertType === 'above' ? '▲ Above' : '▼ Below'}
        </span>
        &nbsp;{fmtPrice(alert.targetPrice)}
      </div>
      <div style={{ fontSize: 11, color: 'var(--t2)', marginTop: 3, fontFamily: 'monospace' }}>
        Current: {fmtPrice(alert.price)}
      </div>
      <div style={{
        fontSize: 9, color: 'var(--t3)', marginTop: 5, letterSpacing: '0.5px',
      }}>
        Click to dismiss
      </div>
    </div>
  );
}

export default function AlertToast() {
  const { state, dispatch } = useTradingContext();
  const { alerts } = state;

  if (!alerts.length) return null;

  return (
    <div style={{
      position:  'fixed',
      top:       50,
      right:     16,
      zIndex:    1000,
      display:   'flex',
      flexDirection: 'column',
      gap:       8,
    }}>
      {alerts.map(alert => (
        <Toast
          key={alert.id}
          alert={alert}
          onDismiss={() => dispatch({ type: 'DISMISS_ALERT', payload: alert.id })}
        />
      ))}
    </div>
  );
}
