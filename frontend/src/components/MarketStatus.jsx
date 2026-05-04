// src/components/MarketStatus.jsx
// Shows open/closed state of major world markets based on local time.

import React, { useState, useEffect } from 'react';

const MARKETS = [
  { name: 'New York',   exchange: 'NYSE',  openH: 9,  closeH: 16, tz: 'America/New_York' },
  { name: 'London',     exchange: 'LSE',   openH: 8,  closeH: 16, tz: 'Europe/London'    },
  { name: 'Tokyo',      exchange: 'TSE',   openH: 9,  closeH: 15, tz: 'Asia/Tokyo'       },
  { name: 'Hong Kong',  exchange: 'HKEX',  openH: 9,  closeH: 16, tz: 'Asia/Hong_Kong'   },
];

function isMarketOpen(market) {
  try {
    const now    = new Date();
    const locale = now.toLocaleString('en-US', { timeZone: market.tz, hour: 'numeric', hour12: false, weekday: 'short' });
    const parts  = locale.split(', ');
    const day    = parts[0]; // Mon, Tue...
    const hour   = parseInt(parts[1], 10);
    const isWeekday = !['Sat', 'Sun'].includes(day);
    return isWeekday && hour >= market.openH && hour < market.closeH;
  } catch {
    return false;
  }
}

export default function MarketStatus() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick(n => n + 1), 30_000); // refresh every 30s
    return () => clearInterval(t);
  }, []);

  return (
    <div style={{
      borderTop: '1px solid var(--border)',
      padding: '10px 12px 12px',
    }}>
      <div className="label-caps" style={{ marginBottom: 10 }}>Market Status</div>

      {MARKETS.map(m => {
        const open = isMarketOpen(m);
        return (
          <div key={m.exchange} style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            marginBottom: 8,
          }}>
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--t2)', lineHeight: 1.3 }}>
                {m.name}
              </div>
              <div style={{ fontSize: 9, color: 'var(--t3)', letterSpacing: '0.5px' }}>
                {m.exchange}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span style={{
                fontSize: 9, fontWeight: 600,
                color: open ? 'var(--green)' : 'var(--t3)',
              }}>
                {open ? 'Open' : 'Closed'}
              </span>
              <div
                className={open ? 'blink' : ''}
                style={{
                  width: 5, height: 5, borderRadius: '50%',
                  background: open ? 'var(--green)' : 'var(--dim)',
                  flexShrink: 0,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
