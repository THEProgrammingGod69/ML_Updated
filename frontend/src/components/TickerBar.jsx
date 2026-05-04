// src/components/TickerBar.jsx
// Fixed 38px top bar with: amber LIVE badge | scrolling price ticker | live clock

import React, { useState, useEffect } from 'react';
import { useTradingContext } from '../context/TradingContext';
import { fmtPrice, fmtPct } from '../utils/formatters';

export default function TickerBar() {
  const { state } = useTradingContext();
  const { stocks } = state;

  const [time, setTime] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const hh = String(time.getHours()).padStart(2, '0');
  const mm = String(time.getMinutes()).padStart(2, '0');
  const ss = String(time.getSeconds()).padStart(2, '0');

  // Duplicate for seamless loop
  const items = [...stocks, ...stocks];

  return (
    <div style={{
      height: 38,
      background: 'var(--surf)',
      borderBottom: '1px solid var(--border)',
      display: 'flex',
      alignItems: 'center',
      overflow: 'hidden',
      flexShrink: 0,
      position: 'relative',
      zIndex: 10,
    }}>
      {/* LIVE badge */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 6,
        padding: '0 14px',
        borderRight: '1px solid var(--border)',
        height: '100%',
        flexShrink: 0,
      }}>
        <div className="blink" style={{
          width: 6, height: 6, borderRadius: '50%',
          background: 'var(--accent)',
        }} />
        <span style={{
          fontSize: 9, fontWeight: 700, letterSpacing: '2px',
          color: 'var(--accent)',
        }}>LIVE</span>
      </div>

      {/* Scrolling ticker — edges fade via mask */}
      <div style={{
        flex: 1,
        overflow: 'hidden',
        maskImage: 'linear-gradient(to right, transparent, black 5%, black 95%, transparent)',
        WebkitMaskImage: 'linear-gradient(to right, transparent, black 5%, black 95%, transparent)',
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 0,
          whiteSpace: 'nowrap',
          animation: 'tickerScroll 35s linear infinite',
          width: 'max-content',
        }}>
          {items.map((s, i) => {
            const isUp = s.changePct >= 0;
            return (
              <span key={i} style={{ padding: '0 20px', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--t1)' }}>{s.symbol}</span>
                <span style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--t2)' }}>·</span>
                <span style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--t1)' }}>
                  {fmtPrice(s.price)}
                </span>
                <span style={{
                  fontSize: 10, fontFamily: 'monospace',
                  color: isUp ? 'var(--green)' : 'var(--red)',
                }}>
                  {isUp ? '▲' : '▼'} {fmtPct(s.changePct)}
                </span>
              </span>
            );
          })}
        </div>
      </div>

      {/* Live clock */}
      <div style={{
        padding: '0 14px',
        borderLeft: '1px solid var(--border)',
        height: '100%',
        display: 'flex', alignItems: 'center',
        flexShrink: 0,
      }}>
        <span style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--t3)', letterSpacing: 1 }}>
          {hh}:{mm}:{ss}
        </span>
      </div>
    </div>
  );
}
