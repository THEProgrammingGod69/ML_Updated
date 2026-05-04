// src/components/StatsBar.jsx
// 4-stat grid: OPEN · HIGH · LOW · VOLUME for the selected stock.

import React from 'react';
import { useTradingContext } from '../context/TradingContext';
import { fmtPrice, fmtVolume } from '../utils/formatters';

function StatCard({ label, value, valueColor }) {
  return (
    <div style={{
      background:   'var(--surf)',
      border:       '1px solid var(--border)',
      borderRadius: 8,
      padding:      '12px 14px',
    }}>
      <div style={{
        fontSize: 9, letterSpacing: '1.5px', fontWeight: 600,
        textTransform: 'uppercase', color: 'var(--t3)',
        marginBottom: 6,
      }}>
        {label}
      </div>
      <div style={{
        fontSize: 15, fontFamily: 'monospace', fontWeight: 700,
        color: valueColor || 'var(--t1)',
      }}>
        {value}
      </div>
    </div>
  );
}

export default function StatsBar() {
  const { state } = useTradingContext();
  const stock = state.stocks.find(s => s.symbol === state.selectedSymbol);
  if (!stock) return null;

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(4, 1fr)',
      gap: 8,
      padding: '10px 14px 14px',
      flexShrink: 0,
    }}>
      <StatCard label="Open"   value={fmtPrice(stock.open)}   valueColor="var(--t1)"    />
      <StatCard label="High"   value={fmtPrice(stock.high)}   valueColor="var(--green)"  />
      <StatCard label="Low"    value={fmtPrice(stock.low)}    valueColor="var(--red)"    />
      <StatCard label="Volume" value={fmtVolume(stock.volume)} valueColor="var(--t1)"   />
    </div>
  );
}
