// src/components/StockHeader.jsx
// Displays selected stock name, price, change, and connection status pill.

import React from 'react';
import { useTradingContext } from '../context/TradingContext';
import { fmtPrice, fmtPct, fmtChange, fmtVolume } from '../utils/formatters';

export default function StockHeader() {
  const { state } = useTradingContext();
  const { stocks, selectedSymbol, isConnected, isDemoMode } = state;
  const stock = stocks.find(s => s.symbol === selectedSymbol);

  if (!stock) return null;

  const isUp     = stock.changePct >= 0;
  const priceColor = isUp ? 'var(--green)' : 'var(--red)';

  return (
    <div style={{
      padding: '14px 18px 12px',
      borderBottom: '1px solid var(--border)',
      background: 'var(--surf)',
      flexShrink: 0,
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>

        {/* Left: Symbol + Name */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 21, fontWeight: 700, color: 'var(--t1)', lineHeight: 1 }}>
              {stock.symbol}
            </span>
            <span style={{
              fontSize: 9, fontWeight: 600, letterSpacing: '1.5px',
              color: 'var(--accent)',
              background: 'rgba(201,151,58,0.1)',
              border: '1px solid rgba(201,151,58,0.2)',
              borderRadius: 4,
              padding: '2px 6px',
              textTransform: 'uppercase',
            }}>
              {stock.sector}
            </span>
          </div>
          <div style={{ fontSize: 13, color: 'var(--t2)', marginTop: 3 }}>
            {stock.name}
          </div>
        </div>

        {/* Right: streaming pill */}
        {isDemoMode ? (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 5,
            padding: '4px 10px',
            background: 'rgba(58,56,48,0.4)',
            border: '1px solid var(--border)',
            borderRadius: 20,
          }}>
            <div style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--accent)' }} className="blink" />
            <span style={{ fontSize: 9, fontWeight: 600, letterSpacing: '1.5px', color: 'var(--accent)' }}>
              DEMO MODE
            </span>
          </div>
        ) : isConnected ? (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 5,
            padding: '4px 10px',
            background: 'rgba(90,158,106,0.08)',
            border: '1px solid rgba(90,158,106,0.2)',
            borderRadius: 20,
          }}>
            <div className="blink" style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--green)' }} />
            <span style={{ fontSize: 9, fontWeight: 600, letterSpacing: '1.5px', color: 'var(--green)' }}>
              STREAMING
            </span>
          </div>
        ) : (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 5,
            padding: '4px 10px',
            background: 'rgba(185,95,85,0.08)',
            border: '1px solid rgba(185,95,85,0.2)',
            borderRadius: 20,
          }}>
            <div style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--red)' }} />
            <span style={{ fontSize: 9, fontWeight: 600, letterSpacing: '1.5px', color: 'var(--red)' }}>
              DISCONNECTED
            </span>
          </div>
        )}
      </div>

      {/* Price row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 10 }}>
        <span style={{
          fontSize: 33, fontFamily: 'monospace', fontWeight: 700,
          color: priceColor, lineHeight: 1,
          transition: 'color 0.2s',
        }}>
          {fmtPrice(stock.price)}
        </span>

        {/* Change badge */}
        <div style={{
          padding: '4px 10px',
          background: isUp ? 'rgba(90,158,106,0.1)' : 'rgba(185,95,85,0.1)',
          border: `1px solid ${isUp ? 'rgba(90,158,106,0.2)' : 'rgba(185,95,85,0.2)'}`,
          borderRadius: 5,
        }}>
          <span style={{ fontSize: 12, fontFamily: 'monospace', fontWeight: 600, color: priceColor }}>
            {fmtChange(stock.changeAbs)}&nbsp;&nbsp;{fmtPct(stock.changePct)}
          </span>
        </div>
      </div>

      {/* Volume */}
      <div style={{ fontSize: 11, color: 'var(--t3)', marginTop: 6 }}>
        Vol&nbsp;{fmtVolume(stock.volume)}
      </div>
    </div>
  );
}
