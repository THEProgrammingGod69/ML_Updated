// src/components/ActivityFeed.jsx
// Right panel — streaming list of recent price ticks (newest on top).
// Each entry fades in with .fade-up animation.

import React from 'react';
import { useTradingContext } from '../context/TradingContext';
import { fmtPrice, fmtTime } from '../utils/formatters';

export default function ActivityFeed() {
  const { state } = useTradingContext();
  const { activity } = state;

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <div className="label-caps" style={{ padding: '10px 12px 8px', flexShrink: 0 }}>
        Activity
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '0 0 8px' }}>
        {activity.length === 0 ? (
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            height: 80, fontSize: 11, color: 'var(--t3)',
          }}>
            Awaiting activity…
          </div>
        ) : (
          activity.map((item, i) => {
            const isUp = item.dir === 'up';
            return (
              <div
                key={`${item.symbol}-${item.time}-${i}`}
                className="fade-up"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '6px 12px',
                  borderBottom: '1px solid var(--border2)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--t1)' }}>
                    {item.symbol}
                  </span>
                  <span style={{
                    fontSize: 10,
                    color: isUp ? 'var(--green)' : 'var(--red)',
                  }}>
                    {isUp ? '▲' : '▼'}
                  </span>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--t1)' }}>
                    {fmtPrice(item.price)}
                  </div>
                  <div style={{ fontSize: 9, color: 'var(--t3)', marginTop: 1 }}>
                    {fmtTime(new Date(item.time))}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
