// src/components/SentimentPanel.jsx
// Sentiment gauge + sector performance mini-bars.

import React from 'react';
import { useTradingContext } from '../context/TradingContext';

const SECTORS = ['Technology', 'Finance', 'Consumer Disc.', 'Automotive'];

export default function SentimentPanel() {
  const { state } = useTradingContext();
  const { sentiment, stocks } = state;

  const isBullish = sentiment >= 50;

  // Compute average changePct per sector
  const sectorStats = SECTORS.map(sector => {
    const inSector = stocks.filter(s => s.sector === sector);
    const avg = inSector.length
      ? inSector.reduce((sum, s) => sum + (s.changePct || 0), 0) / inSector.length
      : 0;
    return { sector, avg: +avg.toFixed(2) };
  });

  return (
    <div style={{
      borderTop: '1px solid var(--border)',
      padding: '10px 12px 12px',
    }}>
      {/* Sentiment */}
      <div className="label-caps" style={{ marginBottom: 10 }}>Sentiment</div>

      {/* Progress bar */}
      <div style={{
        height: 5, borderRadius: 3,
        background: 'var(--border)',
        overflow: 'hidden',
        marginBottom: 6,
      }}>
        <div style={{
          height: '100%',
          width: `${sentiment}%`,
          borderRadius: 3,
          background: isBullish
            ? 'linear-gradient(to right, var(--dim), var(--green))'
            : 'linear-gradient(to right, var(--red), var(--dim))',
          transition: 'width 1.2s ease',
        }} />
      </div>

      {/* Labels */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        marginBottom: 14,
      }}>
        <span style={{ fontSize: 9, color: 'var(--red)', fontWeight: 600, letterSpacing: '1px' }}>BEARISH</span>
        <span style={{
          fontSize: 10, fontFamily: 'monospace', fontWeight: 700,
          color: isBullish ? 'var(--green)' : 'var(--red)',
        }}>{sentiment.toFixed(1)}</span>
        <span style={{ fontSize: 9, color: 'var(--green)', fontWeight: 600, letterSpacing: '1px' }}>BULLISH</span>
      </div>

      {/* Sectors */}
      <div className="label-caps" style={{ marginBottom: 8 }}>Sectors</div>
      {sectorStats.map(({ sector, avg }) => {
        const isPos  = avg >= 0;
        const barW   = Math.min(Math.abs(avg) * 20, 100);
        const short  = sector.length > 10 ? sector.slice(0, 10) : sector;
        return (
          <div key={sector} style={{ marginBottom: 7 }}>
            <div style={{
              display: 'flex', justifyContent: 'space-between',
              marginBottom: 3,
            }}>
              <span style={{ fontSize: 9, color: 'var(--t2)' }}>{short}</span>
              <span style={{
                fontSize: 9, fontFamily: 'monospace',
                color: isPos ? 'var(--green)' : 'var(--red)',
              }}>
                {isPos ? '+' : ''}{avg.toFixed(2)}%
              </span>
            </div>
            <div style={{ height: 3, borderRadius: 2, background: 'var(--border)', overflow: 'hidden' }}>
              <div style={{
                height: '100%',
                width: `${barW}%`,
                background: isPos ? 'var(--green)' : 'var(--red)',
                opacity: 0.7,
                borderRadius: 2,
                transition: 'width 0.8s ease',
              }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
