// src/components/GlobalSearch.jsx
// Cmd+K / Ctrl+K modal for searching stocks.

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useTradingContext } from '../context/TradingContext';

function fmtPrice(n) {
  return '$' + Number(n).toFixed(2);
}

export default function GlobalSearch({ isOpen, onClose }) {
  const { state, dispatch } = useTradingContext();
  const navigate = useNavigate();
  const [query, setQuery]     = useState('');
  const [selected, setSelected] = useState(0);
  const inputRef  = useRef(null);
  const listRef   = useRef(null);

  // Filter stocks in real time
  const results = state.stocks.filter(s => {
    if (!query) return true;
    const q = query.toLowerCase();
    return s.symbol.toLowerCase().startsWith(q) || s.name.toLowerCase().includes(q);
  }).slice(0, 8);

  // Auto-focus input when opened
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelected(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;
    function handleKey(e) {
      if (e.key === 'Escape') { onClose(); return; }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelected(s => Math.min(s + 1, results.length - 1));
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelected(s => Math.max(s - 1, 0));
      }
      if (e.key === 'Enter' && results[selected]) {
        selectStock(results[selected]);
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, selected, results]);

  // Reset selection when query changes
  useEffect(() => { setSelected(0); }, [query]);

  const selectStock = useCallback((stock) => {
    dispatch({ type: 'SELECT_SYMBOL', payload: stock.symbol });
    navigate('/dashboard');
    onClose();
    toast.success(`Viewing ${stock.symbol} →`);
  }, [dispatch, navigate, onClose]);

  if (!isOpen) return null;

  return (
    <>
      {/* Overlay */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0,
          background: 'rgba(0,0,0,0.7)',
          zIndex: 9998,
        }}
      />

      {/* Modal card */}
      <div style={{
        position: 'fixed',
        top: '15%', left: '50%',
        transform: 'translateX(-50%)',
        width: 520, maxWidth: 'calc(100vw - 32px)',
        maxHeight: 480,
        background: 'var(--surf)',
        border: '1px solid var(--border)',
        borderRadius: 12,
        zIndex: 9999,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 24px 64px rgba(0,0,0,0.6)',
      }}>

        {/* Search input */}
        <div style={{
          display: 'flex', alignItems: 'center',
          gap: 12, padding: '0 16px',
          borderBottom: '1px solid var(--border)',
          height: 52, flexShrink: 0,
        }}>
          {/* Magnifying glass */}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--t3)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>

          <input
            ref={inputRef}
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search stocks..."
            style={{
              flex: 1, background: 'none', border: 'none',
              outline: 'none', color: 'var(--t1)', fontSize: 16,
            }}
          />

          <kbd style={{
            background: 'var(--card)', border: '1px solid var(--border)',
            borderRadius: 4, padding: '2px 6px', fontSize: 11,
            color: 'var(--t3)', fontFamily: 'monospace', flexShrink: 0,
          }}>ESC</kbd>
        </div>

        {/* Results list */}
        <div ref={listRef} style={{ overflowY: 'auto', maxHeight: 400 }}>
          {results.length === 0 ? (
            <div style={{ padding: '24px 16px', color: 'var(--t3)', fontSize: 12, textAlign: 'center' }}>
              No results found
            </div>
          ) : results.map((stock, i) => {
            const isSelected = i === selected;
            const isUp = stock.changePct >= 0;
            return (
              <div
                key={stock.symbol}
                onClick={() => selectStock(stock)}
                onMouseEnter={() => setSelected(i)}
                style={{
                  height: 48,
                  display: 'flex', alignItems: 'center',
                  padding: '0 16px',
                  cursor: 'pointer',
                  background: isSelected ? 'var(--card)' : 'none',
                  borderLeft: isSelected ? '2px solid var(--accent)' : '2px solid transparent',
                  transition: 'background 0.1s',
                }}
              >
                {/* Left: symbol + name */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{
                    fontSize: 13, fontWeight: 700,
                    color: isSelected ? 'var(--accent)' : 'var(--t1)',
                  }}>
                    {stock.symbol}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--t2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {stock.name}
                  </div>
                </div>

                {/* Right: price + change% */}
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div style={{ fontSize: 13, fontFamily: 'monospace', color: 'var(--t1)' }}>
                    {fmtPrice(stock.price)}
                  </div>
                  <div style={{ fontSize: 11, color: isUp ? 'var(--green)' : 'var(--red)', fontWeight: 600 }}>
                    {isUp ? '+' : ''}{stock.changePct.toFixed(2)}%
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
