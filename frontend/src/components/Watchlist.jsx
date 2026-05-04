// src/components/Watchlist.jsx
// Scrollable list of all stocks with sparklines.
// Clicking a row dispatches SELECT_SYMBOL.

import React from 'react';
import { useTradingContext } from '../context/TradingContext';
import { fmtPrice, fmtPct } from '../utils/formatters';

function Sparkline({ history, isUp }) {
  if (!history || history.length < 2) {
    return <div style={{ height: 18 }} />;
  }
  const bars = history.slice(-20);
  const prices = bars.map(b => b.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const range = max - min || 1;
  const barColor = isUp ? 'var(--green)' : 'var(--red)';

  return (
    <div style={{
      display: 'flex',
      alignItems: 'flex-end',
      height: 18,
      gap: 1,
    }}>
      {bars.map((b, i) => {
        const heightPct = ((b.price - min) / range) * 100;
        const opacity   = 0.25 + 0.75 * (i / (bars.length - 1));
        return (
          <div
            key={i}
            style={{
              flex: 1,
              height: `${Math.max(heightPct, 8)}%`,
              background: barColor,
              opacity,
              borderRadius: 1,
            }}
          />
        );
      })}
    </div>
  );
}

export default function Watchlist() {
  const { state, dispatch } = useTradingContext();
  const { stocks, selectedSymbol } = state;

  return (
    <div style={{
      flex: 1,
      overflowY: 'auto',
      padding: '8px 0',
    }}>
      <div className="label-caps" style={{ padding: '6px 12px 8px' }}>
        Watchlist
      </div>

      {stocks.map(stock => {
        const isUp     = stock.changePct >= 0;
        const isActive = stock.symbol === selectedSymbol;
        const flashClass = stock.flash === 'up' ? 'flash-up' : stock.flash === 'dn' ? 'flash-dn' : '';

        return (
          <div
            key={stock.symbol}
            className={flashClass}
            onClick={() => dispatch({ type: 'SELECT_SYMBOL', payload: stock.symbol })}
            style={{
              padding: '9px 12px 8px',
              cursor: 'pointer',
              borderLeft: isActive ? '2px solid var(--accent)' : '2px solid transparent',
              background: isActive ? 'rgba(201,151,58,0.06)' : 'transparent',
              transition: 'background 0.15s',
            }}
          >
            {/* Row 1: symbol + price */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--t1)', lineHeight: 1.2 }}>
                  {stock.symbol}
                </div>
                <div style={{ fontSize: 9, color: 'var(--t3)', letterSpacing: '0.5px', marginTop: 1 }}>
                  {stock.sector}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--t1)', lineHeight: 1.2 }}>
                  {fmtPrice(stock.price)}
                </div>
                <div style={{
                  fontSize: 10, fontFamily: 'monospace',
                  color: isUp ? 'var(--green)' : 'var(--red)',
                  marginTop: 1,
                }}>
                  {isUp ? '▲' : '▼'} {fmtPct(stock.changePct)}
                </div>
              </div>
            </div>

            {/* Sparkline */}
            <div style={{ marginTop: 6 }}>
              <Sparkline history={stock.history} isUp={isUp} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
