// src/pages/AlertsPage.jsx
// Full CRUD interface for price alerts.
// Connects to TradingContext to check live distances and to Supabase for persistence.

import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import Navbar from '../components/layout/Navbar';
import { useTradingContext } from '../context/TradingContext';
import { supabase } from '../config/supabase';

// Helper to format currency
const fmt = n => Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function AlertsPage() {
  const { state, dispatch } = useTradingContext();
  const { stocks } = state;

  // Local state for fetched alerts (from DB or demo memory)
  const [dbAlerts, setDbAlerts] = useState([]);

  // Form state
  const [formSymbol, setFormSymbol] = useState('AAPL');
  const [formDir, setFormDir]       = useState('above');
  const [formPrice, setFormPrice]   = useState('');
  const [formLoading, setFormLoading] = useState(false);

  const selectedStock = stocks.find(s => s.symbol === formSymbol);

  // Fetch db alerts on mount
  useEffect(() => {
    if (!supabase) {
      // In demo mode, we just show whatever is in state.alerts + some seed data
      setDbAlerts([
        { id: 'demo1', symbol: 'NVDA', condition: 'above', target_price: 900, is_active: true },
        { id: 'demo2', symbol: 'TSLA', condition: 'below', target_price: 200, is_active: true },
      ]);
      return;
    }
    fetchAlerts();
  }, []);

  const fetchAlerts = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data, error } = await supabase
        .from('price_alerts')
        .select('*, stocks(symbol)')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setDbAlerts(data.map(d => ({
        ...d,
        symbol: d.stocks?.symbol || d.symbol, // fallback if schema differs
      })));
    } catch (err) {
      toast.error('Failed to load alerts');
    }
  };

  const createAlert = async (e) => {
    e.preventDefault();
    const target = parseFloat(formPrice);
    if (!target || target <= 0) { toast.error('Enter a valid target price'); return; }

    setFormLoading(true);
    try {
      if (supabase) {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const stock = stocks.find(s => s.symbol === formSymbol);
          const { error } = await supabase.from('price_alerts').insert({
            user_id: user.id,
            stock_id: stock?.id,
            condition: formDir,
            target_price: target,
          });
          if (error) throw error;
          await fetchAlerts();
        }
      } else {
        // Demo mode
        setDbAlerts([{ id: Date.now().toString(), symbol: formSymbol, condition: formDir, target_price: target, is_active: true }, ...dbAlerts]);
      }
      toast.success(`Alert set for ${formSymbol} ${formDir} $${fmt(target)}`);
      setFormPrice('');
    } catch (err) {
      toast.error('Failed to create alert: ' + err.message);
    } finally {
      setFormLoading(false);
    }
  };

  const deleteAlert = async (id) => {
    try {
      if (supabase) {
        const { error } = await supabase.from('price_alerts').delete().eq('id', id);
        if (error) throw error;
      }
      setDbAlerts(prev => prev.filter(a => a.id !== id));
      toast.success('Alert removed');
    } catch (err) {
      toast.error('Failed to delete alert');
    }
  };

  // State.alerts contains recently triggered alerts sent by socket/demo loop
  const triggeredIds = state.alerts.map(a => a.id);

  // Group alerts into active and triggered
  // For demo, if current price passes target, we consider it triggered locally
  const activeAlerts = [];
  const triggeredAlerts = [];

  dbAlerts.forEach(a => {
    const stock = stocks.find(s => s.symbol === a.symbol);
    const currPrice = stock?.price ?? 0;
    
    // Check local trigger condition if active
    let locallyTriggered = false;
    if (a.is_active && stock) {
      if (a.condition === 'above' && currPrice >= a.target_price) locallyTriggered = true;
      if (a.condition === 'below' && currPrice <= a.target_price) locallyTriggered = true;
    }

    if (!a.is_active || locallyTriggered) {
      triggeredAlerts.push({ ...a, currPrice, locallyTriggered });
    } else {
      activeAlerts.push({ ...a, currPrice, stock });
    }
  });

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

        <div style={{ marginBottom: 24 }}>
          <h1 style={{ fontSize: 20, fontWeight: 700, color: 'var(--t1)' }}>Price Alerts</h1>
          <div style={{ fontSize: 12, color: 'var(--t3)' }}>Get instantly notified when markets move</div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 400px) minmax(0, 1fr)', gap: 24 }}>

          {/* Left: Create Form */}
          <div style={{
            background: 'var(--card)',
            border: '1px solid var(--border)',
            borderLeft: '3px solid var(--accent)',
            borderRadius: 8,
            padding: 20,
            alignSelf: 'start',
          }}>
            <h2 style={{ fontSize: 14, fontWeight: 600, color: 'var(--t1)', marginBottom: 20 }}>New price alert</h2>
            <form onSubmit={createAlert} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              
              <div>
                <label style={labelStyle}>Stock symbol</label>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <select
                    value={formSymbol}
                    onChange={e => setFormSymbol(e.target.value)}
                    style={{ ...inputStyle, width: 120 }}
                  >
                    {stocks.map(s => <option key={s.symbol} value={s.symbol}>{s.symbol}</option>)}
                  </select>
                  {selectedStock && (
                    <span style={{ fontSize: 12, color: 'var(--t2)' }}>
                      Current: <strong style={{ color: 'var(--t1)' }}>${fmt(selectedStock.price)}</strong>
                    </span>
                  )}
                </div>
              </div>

              <div>
                <label style={labelStyle}>Alert type</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => setFormDir('above')}
                    style={formDir === 'above' ? activeToggleStyle : toggleStyle}
                  >
                    Price goes ABOVE ▲
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormDir('below')}
                    style={formDir === 'below' ? activeToggleStyle : toggleStyle}
                  >
                    Price goes BELOW ▼
                  </button>
                </div>
              </div>

              <div>
                <label style={labelStyle}>Target price</label>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--t3)', fontSize: 13 }}>$</span>
                  <input
                    type="number"
                    step="any"
                    min="0.01"
                    placeholder="150.00"
                    value={formPrice}
                    onChange={e => setFormPrice(e.target.value)}
                    required
                    style={{ ...inputStyle, paddingLeft: 24, fontSize: 14 }}
                  />
                </div>
              </div>

              {/* Preview */}
              <div style={{
                background: 'var(--surf)', border: '1px solid var(--border)', borderRadius: 6,
                padding: '10px 14px', fontSize: 12, color: 'var(--t2)', marginTop: 4,
              }}>
                Alert when <strong style={{ color: 'var(--accent)' }}>{formSymbol}</strong> goes {formDir}{' '}
                <strong style={{ color: 'var(--t1)' }}>${formPrice ? fmt(formPrice) : '—'}</strong>
              </div>

              <button
                type="submit"
                disabled={formLoading}
                style={{
                  width: '100%', background: 'var(--accent)', color: '#0e0d0b',
                  border: 'none', borderRadius: 6, padding: '12px 0',
                  fontSize: 13, fontWeight: 700, marginTop: 8, cursor: 'pointer',
                }}
              >
                {formLoading ? 'Creating…' : 'Create alert'}
              </button>
            </form>
          </div>

          {/* Right: Active/Triggered lists */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            
            {/* Triggered */}
            {triggeredAlerts.length > 0 && (
              <div>
                <h3 style={{ fontSize: 12, fontWeight: 600, color: 'var(--t3)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 }}>
                  Triggered alerts
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {triggeredAlerts.map(a => (
                    <AlertCard key={a.id} alert={a} isTriggered={true} onDelete={() => deleteAlert(a.id)} />
                  ))}
                </div>
              </div>
            )}

            {/* Active */}
            <div>
              <h3 style={{ fontSize: 12, fontWeight: 600, color: 'var(--t3)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 }}>
                Active alerts
              </h3>
              {activeAlerts.length === 0 ? (
                <div style={{
                  border: '1px dashed var(--border)', borderRadius: 8, padding: 32,
                  textAlign: 'center', color: 'var(--t3)', fontSize: 13,
                }}>
                  No active alerts. Create one to get notified instantly.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {activeAlerts.map(a => (
                    <AlertCard key={a.id} alert={a} onDelete={() => deleteAlert(a.id)} />
                  ))}
                </div>
              )}
            </div>
            
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function AlertCard({ alert, isTriggered, onDelete }) {
  const { symbol, condition, target_price, currPrice, stock, locallyTriggered } = alert;

  // Calculate distance
  const distance = Math.abs(currPrice - target_price);
  const distanceStr = `$${fmt(distance)} away`;
  
  // Progress bar logic (approximate how close it is within a 10% band)
  let progress = 0;
  if (!isTriggered && stock) {
    const band = target_price * 0.1; // 10% band
    if (distance > band) progress = 0;
    else progress = 100 - ((distance / band) * 100);
  }

  return (
    <div style={{
      background: 'var(--card)',
      border: '1px solid var(--border)',
      borderLeft: `3px solid ${isTriggered ? 'var(--t4)' : 'var(--accent)'}`,
      borderRadius: 8,
      padding: '14px 16px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      opacity: isTriggered && !locallyTriggered ? 0.6 : 1,
    }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{
            background: 'var(--surf)', border: '1px solid var(--border)',
            padding: '2px 6px', borderRadius: 4, fontSize: 10, fontWeight: 700, color: 'var(--t1)'
          }}>{symbol}</span>
          <span style={{ fontSize: 13, color: 'var(--t2)' }}>
            goes {condition} <strong style={{ color: 'var(--t1)' }}>${fmt(target_price)}</strong>
          </span>
        </div>
        
        {isTriggered ? (
          <div style={{ fontSize: 11, color: locallyTriggered ? 'var(--green)' : 'var(--t3)' }}>
            {locallyTriggered ? `Target hit! Current price: $${fmt(currPrice)}` : 'Triggered'}
          </div>
        ) : (
          <div style={{ fontSize: 11, color: 'var(--t3)' }}>
            <span style={{ color: 'var(--t2)' }}>${fmt(currPrice)}</span> → {distanceStr}
            
            {/* Progress bar */}
            <div style={{ width: '100%', maxWidth: 200, height: 4, background: 'var(--surf)', borderRadius: 2, marginTop: 6, overflow: 'hidden' }}>
              <div style={{ width: `${progress}%`, height: '100%', background: 'var(--accent)', transition: 'width 0.3s ease' }} />
            </div>
          </div>
        )}
      </div>

      <button
        onClick={onDelete}
        title="Delete alert"
        style={{
          background: 'none', border: 'none', cursor: 'pointer',
          padding: 8, color: 'var(--t3)', transition: 'color 0.15s',
        }}
        onMouseEnter={e => e.currentTarget.style.color = 'var(--red)'}
        onMouseLeave={e => e.currentTarget.style.color = 'var(--t3)'}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="3 6 5 6 21 6"></polyline>
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
        </svg>
      </button>
    </div>
  );
}

const labelStyle = { display: 'block', fontSize: 11, color: 'var(--t3)', letterSpacing: 0.5, marginBottom: 6, textTransform: 'uppercase' };
const inputStyle = { background: 'var(--surf)', border: '1px solid var(--border)', borderRadius: 6, padding: '10px 12px', color: 'var(--t1)', fontSize: 13, outline: 'none' };
const toggleStyle = { flex: 1, padding: '10px 0', fontSize: 11, fontWeight: 600, background: 'var(--surf)', color: 'var(--t2)', border: '1px solid var(--border)', borderRadius: 6, cursor: 'pointer' };
const activeToggleStyle = { flex: 1, padding: '10px 0', fontSize: 11, fontWeight: 700, background: 'var(--accent)', color: '#0e0d0b', border: '1px solid var(--accent)', borderRadius: 6, cursor: 'pointer' };
