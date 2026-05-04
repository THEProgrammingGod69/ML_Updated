import React from 'react';
import { ErrorBoundary as ReactErrorBoundary } from 'react-error-boundary';

function WidgetError({ name, error, resetErrorBoundary }) {
  return (
    <div style={{
      background:   'var(--card)',
      border:       '1px solid var(--border)',
      borderRadius: 8,
      padding:      16,
      display:      'flex',
      flexDirection:'column',
      alignItems:   'center',
      justifyContent: 'center',
      gap:          8,
      minHeight:    80,
    }}>
      {/* Amber warning triangle (CSS only) */}
      <div style={{
        width: 0, height: 0,
        borderLeft:   '8px solid transparent',
        borderRight:  '8px solid transparent',
        borderBottom: '14px solid var(--accent)',
        opacity: 0.8,
      }} />
      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--t1)' }}>
        {name} failed to load
      </div>
      {error?.message && (
        <div style={{ fontSize: 10, color: 'var(--t3)', textAlign: 'center', maxWidth: 220 }}>
          {error.message.substring(0, 120)}
        </div>
      )}
      <button
        onClick={resetErrorBoundary}
        style={{
          marginTop:    4,
          background:   'none',
          border:       '1px solid var(--accent)',
          borderRadius: 4,
          color:        'var(--accent)',
          fontSize:     11,
          padding:      '4px 12px',
          cursor:       'pointer',
        }}
      >
        Retry
      </button>
    </div>
  );
}

export function WidgetBoundary({ name, children }) {
  return (
    <ReactErrorBoundary
      fallbackRender={({ error, resetErrorBoundary }) => (
        <WidgetError name={name} error={error} resetErrorBoundary={resetErrorBoundary} />
      )}
    >
      {children}
    </ReactErrorBoundary>
  );
}

export default ReactErrorBoundary;
