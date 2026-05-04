// src/components/layout/Navbar.jsx
// Global top navigation bar. 48px height, logo left, nav links center, right section.
// Includes search icon (Cmd+K), mobile hamburger drawer, alert bell, avatar dropdown.

import React, { useState, useRef, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useTradingContext } from '../../context/TradingContext';

const NAV_LINKS = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/portfolio', label: 'Portfolio' },
  { to: '/screener',  label: 'Screener'  },
  { to: '/anomaly',   label: 'Anomaly'   },
  { to: '/backtest',  label: 'Backtest'  },
  { to: '/risk',      label: 'Risk'      },
  { to: '/arena',     label: 'Arena'     },
  { to: '/earnings',  label: 'Earnings'  },
  { to: '/explain',   label: 'Explainer' },
  { to: '/builder',   label: 'Builder'   },
  { to: '/alerts',    label: 'Alerts'    },
  { to: '/news',      label: 'News'      },
];

function getInitials(user) {
  if (!user) return 'GT';
  const meta = user.user_metadata;
  if (meta?.full_name) {
    return meta.full_name.split(' ').map(p => p[0]).join('').toUpperCase().slice(0, 2);
  }
  if (user.email) return user.email[0].toUpperCase();
  return 'GT';
}

function openSearch() {
  window.dispatchEvent(new CustomEvent('tradenova:search'));
}

export default function Navbar() {
  const { state, user, signOut } = useTradingContext();
  const navigate = useNavigate();
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const dropdownRef = useRef(null);

  const alertCount = state.alerts?.length ?? 0;

  useEffect(() => {
    function handleClick(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setAvatarOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleSignOut = async () => {
    setAvatarOpen(false);
    await signOut();
    navigate('/login');
  };

  const initials = getInitials(user);

  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="mobile-overlay"
          style={{
            position: 'fixed', inset: 0,
            background: 'rgba(0,0,0,0.5)',
            zIndex: 499,
          }}
        />
      )}

      {/* Navbar */}
      <nav style={{
        height: 48,
        background: 'var(--surf)',
        borderBottom: '1px solid var(--border)',
        display: 'flex',
        alignItems: 'center',
        paddingInline: 20,
        position: 'sticky',
        top: 0,
        zIndex: 100,
        flexShrink: 0,
        gap: 0,
      }}>

        {/* Left: Logo */}
        <NavLink to="/dashboard" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{
            width: 20, height: 20,
            background: 'var(--accent)',
            borderRadius: 4,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <span style={{ fontSize: 10, fontWeight: 900, color: '#0e0d0b', fontFamily: 'monospace' }}>T</span>
          </div>
          <span style={{
            fontSize: 15, fontWeight: 700,
            color: 'var(--t1)',
            fontFamily: "'Courier New', Courier, monospace",
          }}>TradeNova</span>
        </NavLink>

        {/* Center: Nav links (desktop) */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 2,
          flex: 1, justifyContent: 'center',
        }} className="nav-links-desktop">
          {NAV_LINKS.map(link => (
            <NavLink
              key={link.to}
              to={link.to}
              style={({ isActive }) => ({
                fontSize: 11,
                letterSpacing: '1px',
                textTransform: 'uppercase',
                color: isActive ? 'var(--accent)' : 'var(--t2)',
                textDecoration: 'none',
                padding: '4px 12px',
                borderBottom: isActive ? '2px solid var(--accent)' : '2px solid transparent',
                height: 48,
                display: 'flex',
                alignItems: 'center',
                transition: 'color 0.15s',
                fontWeight: isActive ? 600 : 400,
              })}
            >
              {link.label}
            </NavLink>
          ))}
        </div>

        {/* Right: search + status + alerts + avatar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginLeft: 'auto' }}>

          {/* Search icon with Cmd+K hint */}
          <button
            onClick={openSearch}
            style={{
              background: 'var(--card)', border: '1px solid var(--border)',
              borderRadius: 6, cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '4px 10px', color: 'var(--t2)',
            }}
            className="search-btn-desktop"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <span style={{ fontSize: 10, color: 'var(--t3)', fontFamily: 'monospace' }}>⌘K</span>
          </button>

          {/* Live indicator */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <div style={{
              width: 6, height: 6, borderRadius: '50%',
              background: state.isConnected ? 'var(--green)' : 'var(--t3)',
              animation: state.isConnected ? 'pulse 1.4s ease-in-out infinite' : 'none',
            }} />
            <span style={{
              fontSize: 10, letterSpacing: 1.5,
              textTransform: 'uppercase',
              color: state.isConnected ? 'var(--green)' : 'var(--t3)',
              fontWeight: 600,
            }}>
              {state.isConnected ? 'Live' : 'Demo'}
            </span>
          </div>

          {/* Bell / alerts */}
          <div style={{ position: 'relative', cursor: 'pointer' }} onClick={() => navigate('/alerts')}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--t2)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
              <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
            </svg>
            {alertCount > 0 && (
              <div style={{
                position: 'absolute', top: -4, right: -4,
                width: 14, height: 14,
                background: 'var(--accent)', borderRadius: '50%',
                fontSize: 8, color: '#0e0d0b', fontWeight: 700,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                {alertCount > 9 ? '9+' : alertCount}
              </div>
            )}
          </div>

          {/* Avatar + dropdown */}
          <div ref={dropdownRef} style={{ position: 'relative' }}>
            <div
              onClick={() => setAvatarOpen(o => !o)}
              style={{
                width: 28, height: 28, borderRadius: '50%',
                background: 'var(--accent)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', fontSize: 11, fontWeight: 700,
                color: '#0e0d0b', userSelect: 'none',
              }}
            >
              {initials}
            </div>

            {avatarOpen && (
              <div style={{
                position: 'absolute', top: 36, right: 0,
                background: 'var(--card)', border: '1px solid var(--border)',
                borderRadius: 8, overflow: 'hidden', minWidth: 160,
                boxShadow: '0 8px 24px rgba(0,0,0,0.4)', zIndex: 200,
              }}>
                <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border)' }}>
                  <div style={{ fontSize: 11, color: 'var(--t2)' }}>
                    {user?.email || 'Demo mode'}
                  </div>
                </div>
                <button
                  onClick={() => { setAvatarOpen(false); navigate('/settings'); }}
                  style={menuBtnStyle}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--border)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'none'}
                >
                  ⚙ Settings
                </button>
                <button
                  onClick={handleSignOut}
                  style={{ ...menuBtnStyle, color: 'var(--red)', borderTop: '1px solid var(--border)' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--border)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'none'}
                >
                  ↩ Sign out
                </button>
              </div>
            )}
          </div>

          {/* Hamburger (mobile only) */}
          <button
            onClick={() => setMobileOpen(o => !o)}
            className="hamburger-btn"
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              display: 'none', flexDirection: 'column', gap: 4, padding: 4,
            }}
          >
            <span style={{ width: 18, height: 1.5, background: 'var(--t1)', display: 'block' }} />
            <span style={{ width: 18, height: 1.5, background: 'var(--t1)', display: 'block' }} />
            <span style={{ width: 18, height: 1.5, background: 'var(--t1)', display: 'block' }} />
          </button>
        </div>
      </nav>

      {/* Mobile slide-in drawer */}
      <div style={{
        position: 'fixed',
        top: 0, left: 0, bottom: 0,
        width: 260,
        background: 'var(--surf)',
        borderRight: '1px solid var(--border)',
        transform: mobileOpen ? 'translateX(0)' : 'translateX(-260px)',
        transition: 'transform 250ms ease',
        zIndex: 500,
        padding: 20,
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
      }}>
        <div style={{ marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 20, height: 20, background: 'var(--accent)', borderRadius: 4,
            display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ fontSize: 10, fontWeight: 900, color: '#0e0d0b', fontFamily: 'monospace' }}>T</span>
          </div>
          <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--t1)', fontFamily: 'monospace' }}>TradeNova</span>
        </div>

        {/* Mobile search */}
        <button
          onClick={() => { setMobileOpen(false); openSearch?.(); }}
          style={{
            background: 'var(--card)', border: '1px solid var(--border)',
            borderRadius: 6, padding: '8px 12px', color: 'var(--t2)',
            fontSize: 12, cursor: 'pointer', display: 'flex',
            alignItems: 'center', gap: 8, marginBottom: 8,
          }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          Search stocks...
        </button>

        {NAV_LINKS.map(link => (
          <NavLink
            key={link.to}
            to={link.to}
            onClick={() => setMobileOpen(false)}
            style={({ isActive }) => ({
              fontSize: 13,
              color: isActive ? 'var(--accent)' : 'var(--t2)',
              textDecoration: 'none',
              padding: '10px 12px', borderRadius: 6,
              background: isActive ? 'rgba(201,151,58,0.1)' : 'none',
              borderLeft: isActive ? '2px solid var(--accent)' : '2px solid transparent',
              display: 'block',
            })}
          >
            {link.label}
          </NavLink>
        ))}

        {/* Market status dots */}
        <div style={{ marginTop: 'auto', paddingTop: 16, borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 6 }}>
          <div style={{ width: 6, height: 6, borderRadius: '50%', background: state.isConnected ? 'var(--green)' : 'var(--t3)' }} />
          <span style={{ fontSize: 11, color: 'var(--t3)' }}>{state.isConnected ? 'Live' : 'Demo'}</span>
        </div>
      </div>

      <style>{`
        @media (max-width: 768px) {
          .nav-links-desktop  { display: none !important; }
          .hamburger-btn      { display: flex !important; }
          .search-btn-desktop { display: none !important; }
        }
      `}</style>
    </>
  );
}

const menuBtnStyle = {
  width: '100%', textAlign: 'left',
  background: 'none', border: 'none', cursor: 'pointer',
  color: 'var(--t1)', fontSize: 12, padding: '10px 14px',
  transition: 'background 0.1s',
};
