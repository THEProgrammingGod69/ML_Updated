// src/pages/PortfolioPage.jsx
// Holdings tracker with 30-day portfolio value graph using usePortfolioHistory.

import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  AreaChart, Area, XAxis, YAxis, CartesianGrid, ReferenceLine,
} from 'recharts';
import toast from 'react-hot-toast';
import Navbar from '../components/layout/Navbar';
import { useTradingContext } from '../context/TradingContext';
import { usePortfolioHistory } from '../hooks/usePortfolioHistory';
import { supabase } from '../config/supabase';

const PALETTE = ['#c9973a','#5a9e6a','#6a8fc9','#b95f55','#9a6ac9','#5abfb9','#c9c26a','#c96a9a'];

const DEMO_HOLDINGS = [
  { id: 1, symbol: 'AAPL', qty: 10, avg: 175.00 },
  { id: 2, symbol: 'NVDA', qty: 2,  avg: 820.00 },
  { id: 3, symbol: 'TSLA', qty: 5,  avg: 260.00 },
  { id: 4, symbol: 'MSFT', qty: 8,  avg: 390.00 },
];

function fmt(n, digits = 2) {
  return n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
function fmtUSD(n) {
  const sign = n >= 0 ? '+' : '-';
  return sign + '$' + fmt(Math.abs(n));
}
function fmtAbbr(n) {
  if (n >= 1_000_000) return '$' + (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000)     return '$' + (n / 1_000).toFixed(1) + 'k';
  return '$' + fmt(n);
}

export default function PortfolioPage() {
  const { state } = useTradingContext();
  const { stocks } = state;

  const [holdings, setHoldings] = useState(DEMO_HOLDINGS);
  const [showAddForm, setShowAddForm] = useState(false);
  const [addSymbol, setAddSymbol]     = useState('AAPL');
  const [addQty, setAddQty]           = useState('');
  const [addPrice, setAddPrice]       = useState('');
  const [addLoading, setAddLoading]   = useState(false);

  useEffect(() => {
    if (!supabase) return;
    (async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        const { data, error } = await supabase
          .from('holdings')
          .select('id, symbol:stocks(symbol), stock_id, qty:quantity, avg:avg_buy_price')
          .eq('user_id', user.id);
        if (error) throw error;
        if (data && data.length) {
          setHoldings(data.map(r => ({
            id: r.id,
            stock_id: r.stock_id,
            symbol: r.symbol?.symbol || r.symbol,
            qty: parseFloat(r.qty),
            avg: parseFloat(r.avg),
          })));
        }
      } catch (err) {
        toast.error('Could not load holdings: ' + err.message);
      }
    })();
  }, []);

  const enriched = useMemo(() => holdings.map(h => {
    const stock   = stocks.find(s => s.symbol === h.symbol);
    const current = stock?.price ?? h.avg;
    const value   = h.qty * current;
    const cost    = h.qty * h.avg;
    const pnl     = value - cost;
    const pct     = ((current - h.avg) / h.avg) * 100;
    return { ...h, current, value, cost, pnl, pct, name: stock?.name ?? h.symbol };
  }), [holdings, stocks]);

  const totalValue    = enriched.reduce((s, h) => s + h.value, 0);
  const totalInvested = enriched.reduce((s, h) => s + h.cost, 0);
  const totalPnL      = totalValue - totalInvested;
  const totalPnLPct   = totalInvested > 0 ? (totalPnL / totalInvested) * 100 : 0;
  const bestPerformer = enriched.reduce((best, h) => !best || h.pct > best.pct ? h : best, null);

  const donutData = enriched.map((h, i) => ({
    name: h.symbol, value: h.value, color: PALETTE[i % PALETTE.length],
  }));

  // 30-day portfolio history
  const { history: portfolioHistory } = usePortfolioHistory(holdings, enriched);

  // Compute % change from first to last point
  const histChange = useMemo(() => {
    if (portfolioHistory.length < 2) return null;
    const first = portfolioHistory[0].value;
    const last  = portfolioHistory[portfolioHistory.length - 1].value;
    return { abs: last - first, pct: ((last - first) / first) * 100 };
  }, [portfolioHistory]);

  // 5 evenly spaced X ticks
  const histTicks = useMemo(() => {
    const len = portfolioHistory.length;
    if (len < 2) return [];
    const idxs = [0, Math.floor(len/4), Math.floor(len/2), Math.floor(3*len/4), len-1];
    return idxs.map(i => portfolioHistory[i]?.date).filter(Boolean);
  }, [portfolioHistory]);

  const addHolding = async (e) => {
    e.preventDefault();
    const qty = parseFloat(addQty);
    const avg = parseFloat(addPrice);
    if (!qty || !avg || qty <= 0 || avg <= 0) { toast.error('Enter valid quantity and price'); return; }
    setAddLoading(true);
    try {
      if (supabase) {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error('Not authenticated');
        const stock = stocks.find(s => s.symbol === addSymbol);
        const { error } = await supabase.from('holdings').upsert({
          user_id: user.id, stock_id: stock?.id,
          quantity: qty, avg_buy_price: avg,
        }, { onConflict: 'user_id,stock_id' });
        if (error) throw error;
      }
      setHoldings(prev => {
        const existing = prev.find(h => h.symbol === addSymbol);
        if (existing) {
          const newQty = existing.qty + qty;
          const newAvg = ((existing.qty * existing.avg) + (qty * avg)) / newQty;
          return prev.map(h => h.symbol === addSymbol ? { ...h, qty: newQty, avg: newAvg } : h);
        }
        return [...prev, { id: Date.now(), symbol: addSymbol, qty, avg }];
      });
      toast.success(`Added ${qty} × ${addSymbol}`);
      setAddQty(''); setAddPrice(''); setShowAddForm(false);
    } catch (err) {
      toast.error('Could not add holding: ' + err.message);
    } finally {
      setAddLoading(false);
    }
  };

  const removeHolding = async (id, symbol) => {
    try {
      if (supabase) {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) await supabase.from('holdings').delete().eq('id', id).eq('user_id', user.id);
      }
      setHoldings(prev => prev.filter(h => h.id !== id));
      toast.success(`Removed ${symbol} from portfolio`);
    } catch (err) { toast.error('Could not remove: ' + err.message); }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}
      style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden', background: 'var(--bg)' }}
    >
      <Navbar />
      <div style={{ flex: 1, overflowY: 'auto', padding: 'clamp(16px, 2vw, 28px)' }}>

        <div style={{ marginBottom: 20 }}>
          <h1 style={{ fontSize: 20, fontWeight: 700, color: 'var(--t1)' }}>Portfolio</h1>
          <div style={{ fontSize: 12, color: 'var(--t3)' }}>Track your hypothetical holdings and P&amp;L</div>
        </div>

        {/* Summary cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 24 }} className="portfolio-summary-grid">
          <SummaryCard label="Total Value"    value={`$${fmt(totalValue)}`} />
          <SummaryCard label="Total Invested" value={`$${fmt(totalInvested)}`} />
          <SummaryCard
            label="Unrealized P&L"
            value={fmtUSD(totalPnL)}
            sub={`${totalPnLPct >= 0 ? '+' : ''}${fmt(totalPnLPct)}%`}
            color={totalPnL >= 0 ? 'var(--green)' : 'var(--red)'}
            tint={totalPnL >= 0 ? 'rgba(90,158,106,0.08)' : 'rgba(185,95,85,0.08)'}
          />
          <SummaryCard
            label="Best Performer"
            value={bestPerformer?.symbol ?? '—'}
            sub={bestPerformer ? `${bestPerformer.pct >= 0 ? '+' : ''}${fmt(bestPerformer.pct)}% · $${fmt(bestPerformer.current)}` : ''}
            color={bestPerformer?.pct >= 0 ? 'var(--green)' : 'var(--red)'}
          />
        </div>

        {/* Two-column layout */}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.5fr) minmax(0,1fr)', gap: 16 }} className="portfolio-main-grid">

          {/* Left: holdings table */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--t1)' }}>Holdings</span>
              <button onClick={() => setShowAddForm(p => !p)} style={{ background: 'var(--accent)', color: '#0e0d0b', border: 'none', borderRadius: 6, padding: '5px 12px', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>
                + Add position
              </button>
            </div>

            {showAddForm && (
              <form onSubmit={addHolding} style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8, padding: 14, marginBottom: 12, display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: 8, alignItems: 'end' }}>
                <div>
                  <label style={labelStyle}>Symbol</label>
                  <select value={addSymbol} onChange={e => setAddSymbol(e.target.value)} style={selectStyle}>
                    {stocks.map(s => <option key={s.symbol} value={s.symbol}>{s.symbol}</option>)}
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Quantity</label>
                  <input type="number" min="0.0001" step="any" value={addQty} onChange={e => setAddQty(e.target.value)} required placeholder="10" style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Buy price ($)</label>
                  <input type="number" min="0.01" step="any" value={addPrice} onChange={e => setAddPrice(e.target.value)} required placeholder="150.00" style={inputStyle} />
                </div>
                <button type="submit" disabled={addLoading} style={{ background: 'var(--accent)', color: '#0e0d0b', border: 'none', borderRadius: 6, padding: '8px 14px', fontSize: 12, fontWeight: 700, cursor: 'pointer', height: 34 }}>
                  {addLoading ? '…' : 'Add'}
                </button>
              </form>
            )}

            <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8, overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, minWidth: 480 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    {['Symbol','Name','Qty','Avg Buy','Current','Change%','Value',''].map(h => (
                      <th key={h} style={{ padding: '8px 10px', color: 'var(--t3)', textAlign: 'left', fontSize: 10, letterSpacing: 0.5, textTransform: 'uppercase', fontWeight: 600 }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {enriched.length === 0 ? (
                    <tr><td colSpan={8} style={{ padding: 28, textAlign: 'center', color: 'var(--t3)', fontSize: 12 }}>No holdings yet. Click "Add position" to start.</td></tr>
                  ) : enriched.map(h => (
                    <tr key={h.id} style={{ borderBottom: '1px solid var(--border2)', transition: 'background 0.1s' }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--surf)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                    >
                      <td style={{ padding: '9px 10px', fontWeight: 700, color: 'var(--accent)' }}>{h.symbol}</td>
                      <td style={{ padding: '9px 10px', color: 'var(--t2)', maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{h.name}</td>
                      <td style={{ padding: '9px 10px', color: 'var(--t1)' }}>{fmt(h.qty, 4)}</td>
                      <td style={{ padding: '9px 10px', color: 'var(--t2)' }}>${fmt(h.avg)}</td>
                      <td style={{ padding: '9px 10px', color: 'var(--t1)', fontWeight: 600 }}>${fmt(h.current)}</td>
                      <td style={{ padding: '9px 10px' }}>
                        <span style={{ background: h.pct >= 0 ? 'rgba(90,158,106,0.15)' : 'rgba(185,95,85,0.15)', color: h.pct >= 0 ? 'var(--green)' : 'var(--red)', padding: '2px 7px', borderRadius: 4, fontSize: 11, fontWeight: 600 }}>
                          {h.pct >= 0 ? '+' : ''}{fmt(h.pct)}%
                        </span>
                      </td>
                      <td style={{ padding: '9px 10px', color: 'var(--t1)', fontWeight: 600 }}>${fmt(h.value)}</td>
                      <td style={{ padding: '9px 10px' }}>
                        <button onClick={() => removeHolding(h.id, h.symbol)} style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 4, color: 'var(--red)', padding: '2px 8px', fontSize: 10, cursor: 'pointer' }}>
                          Sell
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right: charts */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

            {/* 30-day portfolio value AreaChart */}
            <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8, padding: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--t1)' }}>Portfolio Value (30d)</div>
                {histChange && (
                  <div style={{ fontSize: 12, fontWeight: 700, color: histChange.pct >= 0 ? 'var(--green)' : 'var(--red)' }}>
                    {histChange.pct >= 0 ? '▲' : '▼'} {Math.abs(histChange.pct).toFixed(2)}%
                  </div>
                )}
              </div>
              <ResponsiveContainer width="100%" height={160}>
                <AreaChart data={portfolioHistory} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="portGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="#c9973a" stopOpacity={0.15} />
                      <stop offset="95%" stopColor="#c9973a" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="2 2" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="date"
                    ticks={histTicks}
                    tickFormatter={v => new Date(v).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    tick={{ fontSize: 9, fill: 'var(--t3)' }}
                    axisLine={false} tickLine={false}
                  />
                  <YAxis
                    tickFormatter={fmtAbbr}
                    tick={{ fontSize: 9, fill: 'var(--t3)' }}
                    axisLine={false} tickLine={false}
                    width={48}
                  />
                  <Tooltip
                    formatter={(v, _, p) => {
                      const prev = portfolioHistory[portfolioHistory.indexOf(p.payload) - 1];
                      const dayChg = prev ? v - prev.value : 0;
                      return [`$${fmt(v)} (${dayChg >= 0 ? '+' : ''}$${fmt(Math.abs(dayChg))})`, 'Value'];
                    }}
                    labelFormatter={v => new Date(v).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}
                    contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', fontSize: 11, borderRadius: 6 }}
                  />
                  <Area type="monotone" dataKey="value" stroke="var(--accent)" strokeWidth={1.5} fill="url(#portGrad)" dot={false} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            {/* Donut chart */}
            <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8, padding: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--t1)', marginBottom: 12 }}>Allocation</div>
              {donutData.length ? (
                <>
                  <ResponsiveContainer width="100%" height={160}>
                    <PieChart>
                      <Pie data={donutData} cx="50%" cy="50%" innerRadius={44} outerRadius={68} paddingAngle={2} dataKey="value">
                        {donutData.map((d, i) => <Cell key={i} fill={d.color} />)}
                      </Pie>
                      <Tooltip
                        formatter={v => [`$${fmt(v)}`, 'Value']}
                        contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 6, fontSize: 11 }}
                        labelStyle={{ color: 'var(--t1)' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
                    {donutData.map((d, i) => (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10 }}>
                        <div style={{ width: 8, height: 8, borderRadius: 2, background: d.color }} />
                        <span style={{ color: 'var(--t2)' }}>{d.name}</span>
                        <span style={{ color: 'var(--t3)' }}>{fmt((d.value / totalValue) * 100)}%</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div style={{ textAlign: 'center', padding: 40, color: 'var(--t3)', fontSize: 12 }}>No data</div>
              )}
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @media (max-width: 768px) {
          .portfolio-summary-grid { grid-template-columns: 1fr 1fr !important; }
          .portfolio-main-grid    { grid-template-columns: 1fr !important; }
        }
        @media (max-width: 480px) {
          .portfolio-summary-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </motion.div>
  );
}

function SummaryCard({ label, value, sub, color, tint }) {
  return (
    <div style={{ background: tint ? `color-mix(in srgb, var(--card) 100%, transparent)` : 'var(--card)', border: '1px solid var(--border)', borderRadius: 10, padding: '14px 16px', backgroundColor: tint || 'var(--card)' }}>
      <div style={{ fontSize: 10, color: 'var(--t3)', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 6 }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 700, color: color ?? 'var(--t1)', lineHeight: 1.2 }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: color ?? 'var(--t3)', marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

const labelStyle  = { display: 'block', fontSize: 10, color: 'var(--t3)', letterSpacing: 0.5, marginBottom: 4 };
const inputStyle  = { width: '100%', background: 'var(--surf)', border: '1px solid var(--border)', borderRadius: 5, padding: '6px 9px', color: 'var(--t1)', fontSize: 12, outline: 'none' };
const selectStyle = { width: '100%', background: 'var(--surf)', border: '1px solid var(--border)', borderRadius: 5, padding: '6px 9px', color: 'var(--t1)', fontSize: 12, outline: 'none' };
