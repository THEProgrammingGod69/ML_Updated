// src/pages/ScreenerPage.jsx
// Filter all stocks from TradingContext by sector, price, change%, exchange.
// No extra API calls — pure JS filtering.

import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import Navbar from '../components/layout/Navbar';
import { useTradingContext } from '../context/TradingContext';
import { supabase } from '../config/supabase';

const SECTORS   = ['All', 'Technology', 'Finance', 'Consumer Disc.', 'Automotive'];
const EXCHANGES = ['All', 'NASDAQ', 'NYSE'];

function fmt(n, d = 2) {
  return Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
}

export default function ScreenerPage() {
  const { state, dispatch } = useTradingContext();
  const navigate = useNavigate();
  const { stocks } = state;

  // Filter state
  const [sector, setSector]     = useState('All');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [changeMode, setChangeMode] = useState('All');    // All | Gainers | Losers | Flat
  const [exchange, setExchange] = useState('All');
  const [sortKey, setSortKey]   = useState('changePctAbs');
  const [sortDir, setSortDir]   = useState('desc');

  const reset = () => {
    setSector('All'); setMinPrice(''); setMaxPrice('');
    setChangeMode('All'); setExchange('All');
    setSortKey('changePctAbs'); setSortDir('desc');
  };

  const filtered = useMemo(() => {
    let arr = stocks.map(s => ({ ...s, changePctAbs: Math.abs(s.changePct) }));

    if (sector !== 'All')  arr = arr.filter(s => s.sector === sector);
    if (exchange !== 'All') arr = arr.filter(s => s.exchange === exchange);
    if (minPrice !== '') arr = arr.filter(s => s.price >= parseFloat(minPrice));
    if (maxPrice !== '') arr = arr.filter(s => s.price <= parseFloat(maxPrice));
    if (changeMode === 'Gainers') arr = arr.filter(s => s.changePct > 1);
    if (changeMode === 'Losers')  arr = arr.filter(s => s.changePct < -1);
    if (changeMode === 'Flat')    arr = arr.filter(s => Math.abs(s.changePct) <= 1);

    arr.sort((a, b) => {
      const av = a[sortKey] ?? 0, bv = b[sortKey] ?? 0;
      return sortDir === 'asc' ? av - bv : bv - av;
    });

    return arr;
  }, [stocks, sector, exchange, minPrice, maxPrice, changeMode, sortKey, sortDir]);

  const toggleSort = (key) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('desc'); }
  };

  const sortIndicator = (key) => sortKey === key ? (sortDir === 'asc' ? ' ▲' : ' ▼') : '';

  const addToWatchlist = async (e, symbol) => {
    e.stopPropagation();
    try {
      if (supabase) {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const stock = stocks.find(s => s.symbol === symbol);
          await supabase.from('watchlist').upsert({ user_id: user.id, stock_id: stock?.id }, { onConflict: 'user_id,stock_id' });
        }
      }
      toast.success(`${symbol} added to watchlist`);
    } catch (err) {
      toast.error('Failed to add: ' + err.message);
    }
  };

  const selectStock = (symbol) => {
    dispatch({ type: 'SELECT_SYMBOL', payload: symbol });
    navigate('/dashboard');
  };

  const COLS = [
    { key: '#',           label: '#',         sortable: false },
    { key: 'symbol',      label: 'Symbol',    sortable: true  },
    { key: 'name',        label: 'Company',   sortable: false },
    { key: 'sector',      label: 'Sector',    sortable: false },
    { key: 'price',       label: 'Price',     sortable: true  },
    { key: 'changePct',   label: 'Change%',   sortable: true  },
    { key: 'high',        label: 'High',      sortable: true  },
    { key: 'low',         label: 'Low',       sortable: true  },
    { key: 'volume',      label: 'Volume',    sortable: true  },
    { key: '',            label: '',          sortable: false  },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2 }}
      style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden', background: 'var(--bg)' }}
    >
      <Navbar />
      <div style={{ flex: 1, overflowY: 'auto', padding: 'clamp(16px, 2vw, 28px)' }}>

        <div style={{ marginBottom: 20 }}>
          <h1 style={{ fontSize: 20, fontWeight: 700, color: 'var(--t1)' }}>Stock Screener</h1>
          <div style={{ fontSize: 12, color: 'var(--t3)' }}>Filter and sort all tracked stocks in real-time</div>
        </div>

        {/* Filter bar */}
        <div style={{
          background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8,
          padding: '14px 16px', marginBottom: 16,
          display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end',
        }}>
          {/* Sector */}
          <div>
            <label style={labelStyle}>Sector</label>
            <select value={sector} onChange={e => setSector(e.target.value)} style={selectStyle}>
              {SECTORS.map(s => <option key={s}>{s}</option>)}
            </select>
          </div>

          {/* Price range */}
          <div>
            <label style={labelStyle}>Price</label>
            <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
              <input type="number" placeholder="Min $" value={minPrice} onChange={e => setMinPrice(e.target.value)} style={{ ...inputStyle, width: 72 }} />
              <span style={{ color: 'var(--t3)', fontSize: 11 }}>—</span>
              <input type="number" placeholder="Max $" value={maxPrice} onChange={e => setMaxPrice(e.target.value)} style={{ ...inputStyle, width: 72 }} />
            </div>
          </div>

          {/* Change % */}
          <div>
            <label style={labelStyle}>Change %</label>
            <div style={{ display: 'flex', gap: 4 }}>
              {['All','Gainers','Losers','Flat'].map(m => (
                <button
                  key={m}
                  onClick={() => setChangeMode(m)}
                  style={{
                    background: changeMode === m ? 'var(--accent)' : 'var(--surf)',
                    color: changeMode === m ? '#0e0d0b' : 'var(--t2)',
                    border: `1px solid ${changeMode === m ? 'var(--accent)' : 'var(--border)'}`,
                    borderRadius: 5, padding: '5px 10px', fontSize: 11, cursor: 'pointer', fontWeight: changeMode === m ? 700 : 400,
                  }}
                >
                  {m === 'Gainers' ? 'Gainers >1%' : m === 'Losers' ? 'Losers <-1%' : m === 'Flat' ? 'Flat ±1%' : m}
                </button>
              ))}
            </div>
          </div>

          {/* Exchange */}
          <div>
            <label style={labelStyle}>Exchange</label>
            <div style={{ display: 'flex', gap: 4 }}>
              {EXCHANGES.map(ex => (
                <button
                  key={ex}
                  onClick={() => setExchange(ex)}
                  style={{
                    background: exchange === ex ? 'var(--accent)' : 'var(--surf)',
                    color: exchange === ex ? '#0e0d0b' : 'var(--t2)',
                    border: `1px solid ${exchange === ex ? 'var(--accent)' : 'var(--border)'}`,
                    borderRadius: 5, padding: '5px 10px', fontSize: 11, cursor: 'pointer', fontWeight: exchange === ex ? 700 : 400,
                  }}
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>

          {/* Reset */}
          <button
            onClick={reset}
            style={{ background: 'none', border: 'none', color: 'var(--accent)', fontSize: 12, cursor: 'pointer', marginLeft: 'auto', paddingBottom: 2 }}
          >
            Reset filters
          </button>
        </div>

        {/* Results table */}
        <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                {COLS.map(col => (
                  <th
                    key={col.label}
                    onClick={() => col.sortable && toggleSort(col.key)}
                    style={{
                      padding: '10px 10px',
                      color: sortKey === col.key ? 'var(--accent)' : 'var(--t3)',
                      textAlign: 'left', fontSize: 10,
                      letterSpacing: 0.5, textTransform: 'uppercase',
                      fontWeight: 600,
                      cursor: col.sortable ? 'pointer' : 'default',
                      userSelect: 'none',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {col.label}{col.sortable && sortIndicator(col.key)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} style={{ padding: 40, textAlign: 'center', color: 'var(--t3)', fontSize: 13 }}>
                    No stocks match your filters
                  </td>
                </tr>
              ) : filtered.map((s, idx) => (
                <tr
                  key={s.symbol}
                  onClick={() => selectStock(s.symbol)}
                  style={{ borderBottom: '1px solid var(--border2)', cursor: 'pointer', transition: 'background 0.1s' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--surf)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  <td style={{ padding: '9px 10px', color: 'var(--t3)' }}>{idx + 1}</td>
                  <td style={{ padding: '9px 10px', fontWeight: 700, color: 'var(--accent)' }}>{s.symbol}</td>
                  <td style={{ padding: '9px 10px', color: 'var(--t2)', maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.name}</td>
                  <td style={{ padding: '9px 10px', color: 'var(--t3)', fontSize: 10 }}>{s.sector}</td>
                  <td style={{ padding: '9px 10px', color: 'var(--t1)', fontWeight: 600 }}>${fmt(s.price)}</td>
                  <td style={{ padding: '9px 10px' }}>
                    <span style={{
                      background: s.changePct >= 0 ? 'rgba(90,158,106,0.15)' : 'rgba(185,95,85,0.15)',
                      color: s.changePct >= 0 ? 'var(--green)' : 'var(--red)',
                      padding: '2px 8px', borderRadius: 4, fontSize: 11, fontWeight: 600,
                    }}>
                      {s.changePct >= 0 ? '+' : ''}{fmt(s.changePct)}%
                    </span>
                  </td>
                  <td style={{ padding: '9px 10px', color: 'var(--t2)' }}>${fmt(s.high)}</td>
                  <td style={{ padding: '9px 10px', color: 'var(--t2)' }}>${fmt(s.low)}</td>
                  <td style={{ padding: '9px 10px', color: 'var(--t3)', fontSize: 11 }}>
                    {(s.volume / 1_000_000).toFixed(1)}M
                  </td>
                  <td style={{ padding: '9px 10px' }}>
                    <button
                      onClick={e => addToWatchlist(e, s.symbol)}
                      title="Add to watchlist"
                      style={{
                        background: 'none', border: '1px solid var(--border)', borderRadius: 4,
                        color: 'var(--accent)', padding: '2px 7px', fontSize: 12, cursor: 'pointer',
                        transition: 'border-color 0.15s',
                      }}
                      onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--accent)'}
                      onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}
                    >
                      +
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ marginTop: 10, fontSize: 11, color: 'var(--t3)' }}>
          Showing {filtered.length} of {stocks.length} stocks
        </div>
      </div>
    </motion.div>
  );
}

const labelStyle = { display: 'block', fontSize: 10, color: 'var(--t3)', letterSpacing: 0.5, marginBottom: 5 };
const inputStyle = { background: 'var(--surf)', border: '1px solid var(--border)', borderRadius: 5, padding: '5px 8px', color: 'var(--t1)', fontSize: 12, outline: 'none' };
const selectStyle = { background: 'var(--surf)', border: '1px solid var(--border)', borderRadius: 5, padding: '5px 8px', color: 'var(--t1)', fontSize: 12, outline: 'none' };
