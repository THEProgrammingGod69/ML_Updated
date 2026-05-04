// src/pages/LandingPage.jsx
// Public-facing marketing page. No auth required. No Navbar — own top bar.
// Sections: Hero · Features · Stats · Tech Stack · CTA · Footer

import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

/* ── Animated counter hook ───────────────────────────────────────────────── */
function useCountUp(target, duration = 1500, active = false) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!active) return;
    const start = Date.now();
    const tick = () => {
      const elapsed = Date.now() - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(eased * target));
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [active, target, duration]);
  return value;
}

/* ── Intersection observer hook ──────────────────────────────────────────── */
function useInView(threshold = 0.2) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setInView(true); },
      { threshold }
    );
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, [threshold]);
  return [ref, inView];
}

/* ── Feature cards data ──────────────────────────────────────────────────── */
const FEATURES = [
  {
    icon: (
      <div style={{ width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{
          width: 10, height: 10, borderRadius: '50%', background: 'var(--accent)',
          animation: 'pulse 1.4s ease-in-out infinite',
          boxShadow: '0 0 0 6px rgba(201,151,58,0.15)',
        }} />
      </div>
    ),
    title: 'Live price streaming',
    body: 'WebSocket-powered real-time prices across all major US markets with sub-second latency.',
  },
  {
    icon: (
      <div style={{ width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{
          width: 0, height: 0,
          borderLeft: '8px solid transparent',
          borderRight: '8px solid transparent',
          borderBottom: '14px solid var(--accent)',
        }} />
      </div>
    ),
    title: 'Intelligent price alerts',
    body: 'Set above/below thresholds — get notified the moment your target price is hit.',
  },
  {
    icon: (
      <div style={{ width: 32, height: 32, display: 'flex', alignItems: 'flex-end', gap: 3, paddingBottom: 2 }}>
        {[10, 18, 14, 22, 16].map((h, i) => (
          <div key={i} style={{ flex: 1, height: h, background: 'var(--accent)', borderRadius: '2px 2px 0 0', opacity: 0.7 + i * 0.06 }} />
        ))}
      </div>
    ),
    title: 'Portfolio analytics',
    body: 'Track your holdings, visualize allocation, and monitor unrealized P&L at a glance.',
  },
];

const STATS = [
  { value: 8, suffix: '', label: 'Markets tracked' },
  { value: 1, suffix: 's', label: '< Latency' },
  { value: 99, suffix: '%', label: 'Uptime SLA' },
  { value: 0, suffix: '', label: 'Cost — Free' },
];

const TECH = ['React', 'Node.js', 'Supabase', 'Socket.io', 'Finnhub'];

export default function LandingPage() {
  const [statsRef, statsInView] = useInView(0.3);
  const [featRef, featInView] = useInView(0.1);

  return (
    <div style={{
      height: '100vh',
      background: 'var(--bg)',
      backgroundImage: `
        linear-gradient(rgba(255,255,255,0.018) 1px, transparent 1px),
        linear-gradient(90deg, rgba(255,255,255,0.018) 1px, transparent 1px)
      `,
      backgroundSize: '40px 40px',
      overflowY: 'auto',
      overflowX: 'hidden',
    }}>

      {/* ── Top bar ────────────────────────────────────────────────────────── */}
      <header style={{
        height: 60,
        display: 'flex',
        alignItems: 'center',
        paddingInline: 'clamp(20px, 5vw, 80px)',
        borderBottom: '1px solid var(--border)',
        background: 'rgba(14,13,11,0.8)',
        backdropFilter: 'blur(12px)',
        position: 'sticky',
        top: 0,
        zIndex: 50,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{
            width: 22, height: 22, background: 'var(--accent)',
            borderRadius: 5, display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <span style={{ fontSize: 11, fontWeight: 900, color: '#0e0d0b', fontFamily: 'monospace' }}>G</span>
          </div>
          <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--t1)', fontFamily: "'Courier New', monospace" }}>
            TradeNova
          </span>
        </div>

        <div style={{ marginLeft: 'auto', display: 'flex', gap: 10 }}>
          <Link to="/login" style={{
            fontSize: 13, color: 'var(--accent)',
            textDecoration: 'none',
            border: '1px solid var(--accent)',
            padding: '6px 16px', borderRadius: 6,
            transition: 'background 0.15s',
          }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(201,151,58,0.1)'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
          >
            Sign in
          </Link>
          <Link to="/signup" style={{
            fontSize: 13, color: '#0e0d0b',
            textDecoration: 'none',
            background: 'var(--accent)',
            padding: '6px 16px', borderRadius: 6,
            fontWeight: 600,
            transition: 'opacity 0.15s',
          }}
            onMouseEnter={e => e.currentTarget.style.opacity = '0.88'}
            onMouseLeave={e => e.currentTarget.style.opacity = '1'}
          >
            Get started
          </Link>
        </div>
      </header>

      {/* ── Hero ───────────────────────────────────────────────────────────── */}
      <section style={{
        minHeight: '80vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'clamp(40px, 8vh, 100px) clamp(20px, 5vw, 80px)',
        textAlign: 'center',
      }}>
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          style={{ marginBottom: 20 }}
        >
          <span style={{
            fontSize: 10, color: 'var(--accent)',
            letterSpacing: 3, textTransform: 'uppercase',
            fontWeight: 600, fontFamily: 'monospace',
          }}>
            Real-Time Financial Intelligence
          </span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          style={{
            fontSize: 'clamp(36px, 6vw, 58px)',
            fontWeight: 700,
            color: 'var(--t1)',
            lineHeight: 1.1,
            maxWidth: 700,
            marginBottom: 24,
          }}
        >
          Markets move fast.<br />
          <span style={{ color: 'var(--accent)' }}>Your data</span> should too.
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          style={{
            fontSize: 16, color: 'var(--t2)',
            maxWidth: 500, lineHeight: 1.7,
            marginBottom: 36,
          }}
        >
          Stream live prices, track your portfolio, and get instant alerts
          when markets move — all in one place.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}
        >
          <Link
            to="/signup"
            style={{
              background: 'var(--accent)',
              color: '#0e0d0b',
              textDecoration: 'none',
              fontSize: 16,
              fontWeight: 700,
              padding: '14px 36px',
              borderRadius: 8,
              transition: 'transform 0.15s, box-shadow 0.15s',
              boxShadow: '0 4px 24px rgba(201,151,58,0.3)',
              display: 'inline-block',
            }}
            onMouseEnter={e => {
              e.currentTarget.style.transform = 'translateY(-2px)';
              e.currentTarget.style.boxShadow = '0 8px 32px rgba(201,151,58,0.45)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 4px 24px rgba(201,151,58,0.3)';
            }}
          >
            Launch Dashboard →
          </Link>
          <span style={{ fontSize: 11, color: 'var(--t3)', letterSpacing: 0.5 }}>
            No credit card required · Free to use · Live data
          </span>
        </motion.div>

        {/* Dashboard preview mockup */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.6 }}
          style={{
            marginTop: 60,
            width: '100%',
            maxWidth: 860,
            background: 'var(--card)',
            border: '1px solid var(--border)',
            borderRadius: 16,
            overflow: 'hidden',
            boxShadow: '0 0 0 1px rgba(201,151,58,0.2), 0 0 60px rgba(201,151,58,0.08), 0 32px 64px rgba(0,0,0,0.6)',
            position: 'relative',
          }}
        >
          {/* Amber glow effect */}
          <div style={{
            position: 'absolute', inset: 0,
            background: 'radial-gradient(ellipse at 50% 0%, rgba(201,151,58,0.06) 0%, transparent 70%)',
            pointerEvents: 'none',
          }} />

          {/* Fake window chrome */}
          <div style={{
            background: 'var(--surf)',
            borderBottom: '1px solid var(--border)',
            padding: '8px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}>
            {['#b95f55', '#c9973a', '#5a9e6a'].map(c => (
              <div key={c} style={{ width: 8, height: 8, borderRadius: '50%', background: c }} />
            ))}
            <div style={{
              marginLeft: 12,
              background: 'var(--card)',
              border: '1px solid var(--border)',
              borderRadius: 4, padding: '2px 10px',
              fontSize: 10, color: 'var(--t3)',
              flex: 1, maxWidth: 200,
            }}>TradeNova.app/dashboard</div>
          </div>

          {/* Fake dashboard content */}
          <div style={{ padding: 0, display: 'flex', height: 320 }}>
            {/* Left sidebar mockup */}
            <div style={{ width: 130, background: 'var(--surf)', borderRight: '1px solid var(--border)', padding: 12 }}>
              <div style={{ fontSize: 8, color: 'var(--t3)', letterSpacing: 1.5, marginBottom: 10, textTransform: 'uppercase' }}>Watchlist</div>
              {['AAPL', 'NVDA', 'TSLA', 'MSFT', 'AMZN', 'META'].map((sym, i) => (
                <div key={sym} style={{
                  display: 'flex', justifyContent: 'space-between',
                  padding: '5px 0', borderBottom: '1px solid var(--border2)',
                  alignItems: 'center',
                }}>
                  <span style={{ fontSize: 10, color: i === 0 ? 'var(--accent)' : 'var(--t1)', fontWeight: i === 0 ? 600 : 400 }}>{sym}</span>
                  <span style={{ fontSize: 9, color: i % 3 === 0 ? 'var(--red)' : 'var(--green)' }}>
                    {i % 3 === 0 ? '−1.2%' : '+2.4%'}
                  </span>
                </div>
              ))}
            </div>

            {/* Center chart mockup */}
            <div style={{ flex: 1, padding: 16, position: 'relative' }}>
              <div style={{ fontSize: 9, color: 'var(--t3)', marginBottom: 4, letterSpacing: 1, textTransform: 'uppercase' }}>AAPL · Apple Inc.</div>
              <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--t1)', marginBottom: 2 }}>$189.45</div>
              <div style={{ fontSize: 11, color: 'var(--green)', marginBottom: 16 }}>▲ +2.34%</div>
              {/* Fake sparkline */}
              <svg width="100%" height="140" viewBox="0 0 400 140" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#c9973a" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#c9973a" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M0,90 C20,85 40,95 70,80 S120,60 150,65 S200,75 230,55 S280,35 310,42 S360,38 400,30"
                  fill="none" stroke="#c9973a" strokeWidth="2"
                />
                <path
                  d="M0,90 C20,85 40,95 70,80 S120,60 150,65 S200,75 230,55 S280,35 310,42 S360,38 400,30 L400,140 L0,140 Z"
                  fill="url(#chartGrad)"
                />
              </svg>
            </div>

            {/* Right panel mockup */}
            <div style={{ width: 120, background: 'var(--surf)', borderLeft: '1px solid var(--border)', padding: 12 }}>
              <div style={{ fontSize: 8, color: 'var(--t3)', letterSpacing: 1.5, marginBottom: 10, textTransform: 'uppercase' }}>Activity</div>
              {['NVDA ▲', 'AAPL ▼', 'TSLA ▲', 'MSFT ▲', 'META ▼'].map((item, i) => (
                <div key={i} style={{
                  fontSize: 10, padding: '5px 0',
                  borderBottom: '1px solid var(--border2)',
                  color: item.includes('▲') ? 'var(--green)' : 'var(--red)',
                }}>
                  {item}
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </section>

      {/* Fade divider */}
      <div style={{
        height: 80,
        background: 'linear-gradient(transparent, var(--bg))',
        marginTop: -80,
        position: 'relative',
        zIndex: 1,
        pointerEvents: 'none',
      }} />

      {/* ── Features ───────────────────────────────────────────────────────── */}
      <section ref={featRef} style={{
        padding: 'clamp(60px, 8vh, 100px) clamp(20px, 5vw, 80px)',
        maxWidth: 1100,
        margin: '0 auto',
      }}>
        <div style={{ textAlign: 'center', marginBottom: 48 }}>
          <div style={{ fontSize: 10, color: 'var(--accent)', letterSpacing: 3, textTransform: 'uppercase', marginBottom: 12, fontWeight: 600 }}>
            What it does
          </div>
          <h2 style={{ fontSize: 'clamp(24px, 4vw, 34px)', fontWeight: 700, color: 'var(--t1)' }}>
            Everything you need to trade smarter
          </h2>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 20 }}>
          {FEATURES.map((feat, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 30 }}
              animate={featInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.5, delay: i * 0.12 }}
              style={{
                background: 'var(--card)',
                border: '1px solid var(--border)',
                borderRadius: 12,
                padding: 28,
                transition: 'border-color 0.2s, transform 0.2s',
                cursor: 'default',
              }}
              onMouseEnter={e => {
                e.currentTarget.style.borderColor = 'rgba(201,151,58,0.4)';
                e.currentTarget.style.transform = 'translateY(-3px)';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.borderColor = 'var(--border)';
                e.currentTarget.style.transform = 'translateY(0)';
              }}
            >
              <div style={{ marginBottom: 16 }}>{feat.icon}</div>
              <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--t1)', marginBottom: 10 }}>{feat.title}</div>
              <div style={{ fontSize: 13, color: 'var(--t2)', lineHeight: 1.6 }}>{feat.body}</div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── Stats band ─────────────────────────────────────────────────────── */}
      <section ref={statsRef} style={{
        background: '#0a0908',
        borderTop: '1px solid var(--border)',
        borderBottom: '1px solid var(--border)',
        padding: 'clamp(40px, 6vh, 70px) clamp(20px, 5vw, 80px)',
      }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
          gap: 32,
          maxWidth: 860,
          margin: '0 auto',
          textAlign: 'center',
        }}>
          <StatItem target={8} suffix=" Markets" label="Access to US equities" active={statsInView} />
          <StatItem target={1} suffix="s Latency" label="WebSocket sub-second" active={statsInView} />
          <StatItem target={24} suffix="/7 Live" label="Real-time WebSocket" active={statsInView} />
          <StatItem target={0} suffix=" Cost" label="Free to use" active={statsInView} />
        </div>
      </section>

      {/* ── Tech stack callout ─────────────────────────────────────────────── */}
      <section style={{
        padding: 'clamp(50px, 7vh, 80px) clamp(20px, 5vw, 80px)',
        textAlign: 'center',
      }}>
        <div style={{ fontSize: 12, color: 'var(--t3)', marginBottom: 20, letterSpacing: 1 }}>Built with</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
          {TECH.map(t => (
            <span key={t} style={{
              background: 'var(--card)',
              border: '1px solid var(--border)',
              color: 'var(--accent)',
              fontSize: 11,
              padding: '5px 14px',
              borderRadius: 99,
              fontWeight: 500,
              letterSpacing: 0.5,
            }}>
              {t}
            </span>
          ))}
        </div>
      </section>

      {/* ── CTA footer ─────────────────────────────────────────────────────── */}
      <section style={{
        padding: 'clamp(60px, 8vh, 100px) clamp(20px, 5vw, 80px)',
        textAlign: 'center',
        background: `linear-gradient(to bottom, transparent, rgba(201,151,58,0.04) 50%, transparent)`,
      }}>
        <h2 style={{ fontSize: 'clamp(26px, 4vw, 36px)', fontWeight: 700, color: 'var(--t1)', marginBottom: 12 }}>
          Ready to start?
        </h2>
        <p style={{ fontSize: 15, color: 'var(--t2)', marginBottom: 32 }}>
          Sign up free and launch your dashboard in seconds.
        </p>
        <div style={{ display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link to="/signup" style={{
            background: 'var(--accent)', color: '#0e0d0b',
            textDecoration: 'none', fontSize: 14, fontWeight: 700,
            padding: '12px 28px', borderRadius: 8,
            transition: 'opacity 0.15s',
          }}
            onMouseEnter={e => e.currentTarget.style.opacity = '0.88'}
            onMouseLeave={e => e.currentTarget.style.opacity = '1'}
          >
            Get started free
          </Link>
          <a
            href="https://github.com"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              color: 'var(--accent)',
              textDecoration: 'none',
              fontSize: 14,
              border: '1px solid var(--accent)',
              padding: '12px 28px',
              borderRadius: 8,
              transition: 'background 0.15s',
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(201,151,58,0.08)'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
          >
            View on GitHub
          </a>
        </div>
      </section>

      {/* ── Footer ─────────────────────────────────────────────────────────── */}
      <footer style={{
        borderTop: '1px solid var(--border)',
        padding: '20px clamp(20px, 5vw, 80px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 12,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <div style={{ width: 16, height: 16, background: 'var(--accent)', borderRadius: 4 }} />
          <span style={{ fontSize: 12, color: 'var(--t3)', fontFamily: 'monospace', fontWeight: 700 }}>TradeNova</span>
        </div>
        <span style={{ fontSize: 11, color: 'var(--t3)' }}>Built for Full Stack Development Course Project</span>
        <span style={{ fontSize: 11, color: 'var(--t3)' }}>© 2026 TradeNova</span>
      </footer>
    </div>
  );
}

function StatItem({ target, suffix, label, active }) {
  const count = useCountUp(target, 1400, active);
  return (
    <div>
      <div style={{ fontSize: 'clamp(24px, 4vw, 32px)', fontWeight: 700, color: 'var(--accent)', marginBottom: 4 }}>
        {count}{suffix}
      </div>
      <div style={{ fontSize: 11, color: 'var(--t3)' }}>{label}</div>
    </div>
  );
}
