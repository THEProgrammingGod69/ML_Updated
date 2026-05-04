// src/pages/SettingsPage.jsx
// User settings, profile management, preferences, and project info.

import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import Navbar from '../components/layout/Navbar';
import { useTradingContext } from '../context/TradingContext';
import { usePushNotifications } from '../hooks/usePushNotifications';
import { supabase } from '../config/supabase';

const TABS = ['Profile', 'Watchlist', 'Notifications', 'About'];

const SHORTCUTS = [
  { action: 'Open search',       keys: ['⌘', 'K'] },
  { action: 'Next stock',        keys: ['J'] },
  { action: 'Previous stock',    keys: ['K'] },
  { action: 'Timeframe 1D',      keys: ['1'] },
  { action: 'Timeframe 1W',      keys: ['2'] },
  { action: 'Timeframe 1M',      keys: ['3'] },
  { action: 'Timeframe 3M',      keys: ['4'] },
  { action: 'Go to Alerts',      keys: ['A'] },
  { action: 'Go to Portfolio',   keys: ['P'] },
  { action: 'Go to News',        keys: ['N'] },
];

export default function SettingsPage() {
  const { state, user, signOut } = useTradingContext();
  const { permission, requestPermission } = usePushNotifications();
  const [activeTab, setActiveTab] = useState('Profile');

  const [fullName, setFullName] = useState(user?.user_metadata?.full_name || '');
  const [username, setUsername] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [dbWatchlist, setDbWatchlist] = useState([]);
  const [addSymbolInput, setAddSymbolInput] = useState('');

  const [notifEmail, setNotifEmail] = useState(true);
  const [notifSound, setNotifSound] = useState(true);
  const [notifFeed, setNotifFeed]   = useState(true);

  useEffect(() => {
    if (user) setFullName(user.user_metadata?.full_name || '');
  }, [user]);

  useEffect(() => {
    if (!supabase || !user) return;
    (async () => {
      try {
        const { data, error } = await supabase
          .from('watchlist')
          .select('id, stocks(symbol)')
          .eq('user_id', user.id);
        if (!error && data) {
          setDbWatchlist(data.map(r => ({ id: r.id, symbol: r.stocks?.symbol || r.symbol })));
        }
      } catch (e) { console.error(e); }
    })();
  }, [user]);

  const initials = (() => {
    if (fullName) return fullName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
    if (user?.email) return user.email[0].toUpperCase();
    return 'GT';
  })();

  const saveProfile = async (e) => {
    e.preventDefault();
    if (!supabase || !user) { toast.success('Demo mode: Profile settings saved locally.'); return; }
    setSavingProfile(true);
    try {
      const { error } = await supabase.auth.updateUser({ data: { full_name: fullName } });
      if (error) throw error;
      toast.success('Profile updated');
    } catch (err) {
      toast.error('Failed to update profile: ' + err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const removeWatchlist = async (id, symbol) => {
    if (!supabase || !user) { toast.success('Demo mode: ' + symbol + ' removed'); return; }
    try {
      await supabase.from('watchlist').delete().eq('id', id);
      setDbWatchlist(prev => prev.filter(w => w.id !== id));
      toast.success('Removed from watchlist');
    } catch (e) { toast.error('Failed to remove'); }
  };

  const addWatchlist = async (e) => {
    e.preventDefault();
    const sym = addSymbolInput.toUpperCase();
    if (!sym) return;
    if (!supabase || !user) { setAddSymbolInput(''); toast.success('Demo mode: ' + sym + ' added'); return; }
    try {
      const stock = state.stocks.find(s => s.symbol === sym);
      if (!stock) throw new Error('Stock not found in platform');
      const { data, error } = await supabase.from('watchlist').insert({ user_id: user.id, stock_id: stock.id }).select();
      if (error) throw error;
      if (data?.length) setDbWatchlist(prev => [...prev, { id: data[0].id, symbol: stock.symbol }]);
      setAddSymbolInput('');
      toast.success(sym + ' added');
    } catch (err) { toast.error(err.message); }
  };

  const handleEnablePush = async () => {
    const result = await requestPermission();
    if (result === 'granted') {
      toast.success('Push notifications enabled');
    } else {
      toast.error('Permission denied. Enable notifications in your browser settings.');
    }
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'Profile':
        return (
          <div style={{ maxWidth: 460 }}>
            <h2 style={{ fontSize: 16, fontWeight: 600, color: 'var(--t1)', marginBottom: 24 }}>Profile Settings</h2>

            <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 32 }}>
              <div style={{
                width: 80, height: 80, borderRadius: '50%', background: 'var(--accent)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 28, fontWeight: 700, color: '#0e0d0b',
              }}>
                {initials}
              </div>
              <div>
                <button style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--t1)', padding: '6px 12px', fontSize: 12, cursor: 'pointer', marginBottom: 6 }}>
                  Change Avatar
                </button>
                <div style={{ fontSize: 10, color: 'var(--t3)' }}>JPG or PNG, max 2MB</div>
              </div>
            </div>

            <form onSubmit={saveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label style={labelStyle}>Full Name</label>
                <input style={inputStyle} value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Jane Doe" />
              </div>
              <div>
                <label style={labelStyle}>Email Address</label>
                <input style={{ ...inputStyle, opacity: 0.6, cursor: 'not-allowed' }} value={user?.email || 'demo@user.com'} disabled />
              </div>
              <div>
                <label style={labelStyle}>Username</label>
                <input style={inputStyle} value={username} onChange={e => setUsername(e.target.value)} placeholder="@janedoe" />
              </div>
              <button disabled={savingProfile} type="submit" style={{ background: 'var(--accent)', color: '#0e0d0b', border: 'none', borderRadius: 6, padding: '10px 0', fontSize: 13, fontWeight: 700, cursor: 'pointer', width: 140, marginTop: 8 }}>
                {savingProfile ? 'Saving...' : 'Save changes'}
              </button>
            </form>

            <div style={{ marginTop: 48, borderTop: '1px solid var(--border)', paddingTop: 24 }}>
              <h3 style={{ fontSize: 14, color: 'var(--red)', marginBottom: 8 }}>Danger Zone</h3>
              <p style={{ fontSize: 12, color: 'var(--t2)', marginBottom: 12 }}>Permanently delete your account and all data.</p>
              <button style={{ background: 'none', border: '1px solid var(--red)', color: 'var(--red)', borderRadius: 6, padding: '8px 16px', fontSize: 12, cursor: 'pointer' }}>
                Delete account
              </button>
            </div>
          </div>
        );

      case 'Watchlist': {
        const wlDisplay = (supabase && user) ? dbWatchlist.map(w => w.symbol) : state.watchlist;
        return (
          <div style={{ maxWidth: 640 }}>
            <h2 style={{ fontSize: 16, fontWeight: 600, color: 'var(--t1)', marginBottom: 20 }}>Your Saved Stocks</h2>
            <form onSubmit={addWatchlist} style={{ display: 'flex', gap: 10, marginBottom: 24 }}>
              <input style={{ ...inputStyle, flex: 1, maxWidth: 200 }} placeholder="Enter symbol (e.g. AAPL)" value={addSymbolInput} onChange={e => setAddSymbolInput(e.target.value)} />
              <button type="submit" style={{ background: 'var(--accent)', color: '#0e0d0b', border: 'none', borderRadius: 6, padding: '8px 16px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                Add stock
              </button>
            </form>
            <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    {['Symbol', 'Current Price', 'Action'].map(h => (
                      <th key={h} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--t3)', fontSize: 10, textTransform: 'uppercase' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {wlDisplay.map((sym, idx) => {
                    const st = state.stocks.find(s => s.symbol === sym);
                    const dbItem = dbWatchlist.find(w => w.symbol === sym);
                    const id = dbItem?.id || idx;
                    return (
                      <tr key={sym} style={{ borderBottom: '1px solid var(--border2)' }}>
                        <td style={{ padding: '12px', fontWeight: 600, color: 'var(--accent)' }}>{sym}</td>
                        <td style={{ padding: '12px', color: 'var(--t1)' }}>${st?.price?.toFixed(2) || '---'}</td>
                        <td style={{ padding: '12px' }}>
                          <button onClick={() => removeWatchlist(id, sym)} style={{ background: 'none', border: '1px solid var(--border)', color: 'var(--red)', borderRadius: 4, padding: '4px 8px', fontSize: 11, cursor: 'pointer' }}>
                            Remove
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {wlDisplay.length === 0 && (
                    <tr><td colSpan={3} style={{ padding: 24, textAlign: 'center', color: 'var(--t3)' }}>No stocks in watchlist</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      }

      case 'Notifications':
        return (
          <div style={{ maxWidth: 460 }}>
            <h2 style={{ fontSize: 16, fontWeight: 600, color: 'var(--t1)', marginBottom: 24 }}>Notification Preferences</h2>

            {/* Push notification permission banner */}
            <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8, padding: 16, marginBottom: 24 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--t1)', marginBottom: 6 }}>Browser Push Notifications</div>
              {permission === 'default' && (
                <>
                  <div style={{ fontSize: 12, color: 'var(--t2)', marginBottom: 12 }}>
                    Get instant alerts when your price targets are reached.
                  </div>
                  <button
                    onClick={handleEnablePush}
                    style={{ background: 'var(--accent)', color: '#0e0d0b', border: 'none', borderRadius: 6, padding: '8px 16px', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                  >
                    Enable push notifications
                  </button>
                </>
              )}
              {permission === 'granted' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--green)' }} />
                  <span style={{ fontSize: 12, color: 'var(--green)' }}>Push notifications active</span>
                </div>
              )}
              {permission === 'denied' && (
                <div style={{ fontSize: 12, color: 'var(--t2)', lineHeight: 1.6 }}>
                  Notifications are blocked. To re-enable:<br />
                  <strong style={{ color: 'var(--t1)' }}>Chrome:</strong> Click the lock icon → Site settings → Notifications → Allow<br />
                  <strong style={{ color: 'var(--t1)' }}>Firefox:</strong> Click the lock icon → Connection secure → More information → Permissions
                </div>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <ToggleRow label="Email alerts when price target is hit" description="Receive an email instantly." checked={notifEmail} onChange={setNotifEmail} />
              <div style={{ height: 1, background: 'var(--border2)' }} />
              <ToggleRow label="Sound alert on trigger" description="Play a notification sound in dashboard." checked={notifSound} onChange={setNotifSound} />
              <div style={{ height: 1, background: 'var(--border2)' }} />
              <ToggleRow label="Show activity feed on dashboard" description="Display recent platform trades." checked={notifFeed} onChange={setNotifFeed} />
            </div>

            <button style={{ marginTop: 32, background: 'var(--accent)', color: '#0e0d0b', border: 'none', borderRadius: 6, padding: '10px 16px', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
              Save preferences
            </button>
          </div>
        );

      case 'About':
        return (
          <div style={{ maxWidth: 560 }}>
            <h2 style={{ fontSize: 16, fontWeight: 600, color: 'var(--t1)', marginBottom: 24 }}>About Platform</h2>

            <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, padding: 24, marginBottom: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                <div style={{ width: 32, height: 32, background: 'var(--accent)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ fontSize: 18, fontWeight: 900, color: '#0e0d0b', fontFamily: 'monospace' }}>T</span>
                </div>
                <div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--t1)', fontFamily: 'monospace' }}>TradeNova v1.0</div>
                  <div style={{ fontSize: 12, color: 'var(--t3)' }}>Real-Time Financial Trading Dashboard</div>
                </div>
              </div>

              <p style={{ fontSize: 13, color: 'var(--t2)', lineHeight: 1.6, marginBottom: 20 }}>
                Built for Full-Stack Development Course. Features sub-second WebSocket live data streaming, intelligent alerts, portfolio tracking, and real-time news integration.
              </p>

              <div style={{ marginBottom: 20 }}>
                <div style={{ fontSize: 11, color: 'var(--t3)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>Tech Stack</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {['React 18', 'Vite', 'Node.js', 'Express', 'Socket.io', 'Supabase', 'Finnhub', 'Recharts'].map(t => (
                    <span key={t} style={{ background: 'var(--surf)', border: '1px solid var(--border)', borderRadius: 12, padding: '4px 10px', fontSize: 11, color: 'var(--accent)' }}>
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid var(--border2)', paddingTop: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: state.isConnected ? 'var(--green)' : 'var(--red)', animation: state.isConnected ? 'pulse 1.5s infinite' : 'none' }} />
                  <span style={{ fontSize: 12, color: state.isConnected ? 'var(--green)' : 'var(--red)' }}>
                    Backend {state.isConnected ? 'Connected' : 'Disconnected'}
                  </span>
                </div>
                <a href="https://github.com" target="_blank" rel="noopener noreferrer" style={{ background: 'none', border: '1px solid var(--accent)', color: 'var(--accent)', borderRadius: 6, padding: '6px 12px', fontSize: 11, textDecoration: 'none' }}>
                  GitHub Link
                </a>
              </div>
            </div>

            {/* Keyboard shortcuts reference */}
            <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, padding: 24 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--t1)', marginBottom: 16 }}>Keyboard Shortcuts</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 24px' }}>
                {SHORTCUTS.map(({ action, keys }) => (
                  <div key={action} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--border2)' }}>
                    <span style={{ fontSize: 12, color: 'var(--t2)' }}>{action}</span>
                    <div style={{ display: 'flex', gap: 3 }}>
                      {keys.map((k, i) => (
                        <kbd key={i} style={{
                          background: 'var(--surf)', border: '1px solid var(--border)',
                          borderRadius: 4, padding: '2px 6px',
                          fontSize: 11, color: 'var(--t1)',
                          fontFamily: 'monospace',
                        }}>{k}</kbd>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );

      default: return null;
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2 }}
      style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden', background: 'var(--bg)' }}
    >
      <Navbar />
      <div style={{ flex: 1, overflowY: 'auto', padding: 'clamp(16px, 3vh, 40px) clamp(16px, 5vw, 60px)' }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, color: 'var(--t1)', marginBottom: 32 }}>Settings</h1>

        <div style={{ display: 'flex', gap: 40, flexDirection: 'row', flexWrap: 'wrap' }}>
          <div style={{ width: 160, display: 'flex', flexDirection: 'column', gap: 4 }}>
            {TABS.map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                style={{
                  background: activeTab === tab ? 'rgba(201,151,58,0.06)' : 'transparent',
                  border: 'none', textAlign: 'left',
                  padding: '10px 14px', fontSize: 13, borderRadius: 6, cursor: 'pointer',
                  color: activeTab === tab ? 'var(--accent)' : 'var(--t2)',
                  fontWeight: activeTab === tab ? 600 : 400,
                  borderLeft: activeTab === tab ? '3px solid var(--accent)' : '3px solid transparent',
                }}
              >
                {tab}
              </button>
            ))}
          </div>

          <div style={{ flex: 1, minWidth: 280 }}>
            <motion.div key={activeTab} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2 }}>
              {renderTabContent()}
            </motion.div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function ToggleRow({ label, description, checked, onChange }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <div>
        <div style={{ fontSize: 13, color: 'var(--t1)', fontWeight: 500, marginBottom: 4 }}>{label}</div>
        <div style={{ fontSize: 11, color: 'var(--t3)' }}>{description}</div>
      </div>
      <button
        onClick={() => onChange(!checked)}
        style={{ width: 36, height: 20, borderRadius: 10, background: checked ? 'var(--accent)' : 'var(--border)', border: 'none', cursor: 'pointer', position: 'relative', transition: 'background 0.2s' }}
      >
        <div style={{ width: 14, height: 14, borderRadius: '50%', background: '#0e0d0b', position: 'absolute', top: 3, left: checked ? 19 : 3, transition: 'left 0.2s' }} />
      </button>
    </div>
  );
}

const labelStyle = { display: 'block', fontSize: 11, color: 'var(--t3)', letterSpacing: 0.5, marginBottom: 6, textTransform: 'uppercase' };
const inputStyle = { width: '100%', background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 6, padding: '10px 12px', color: 'var(--t1)', fontSize: 13, outline: 'none' };
