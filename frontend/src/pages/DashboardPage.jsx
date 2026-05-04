// src/pages/DashboardPage.jsx
// Assembles the 3-column dashboard layout with error boundaries on every widget.

import React, { useState, useEffect } from 'react';
import { useTradingContext } from '../context/TradingContext';
import { motion } from 'framer-motion';
import Navbar       from '../components/layout/Navbar';
import { useSocket }    from '../hooks/useSocket';
import { useStockData } from '../hooks/useStockData';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { WidgetBoundary } from '../components/ErrorBoundary';

import TickerBar      from '../components/TickerBar';
import Watchlist      from '../components/Watchlist';
import MarketStatus   from '../components/MarketStatus';
import StockHeader    from '../components/StockHeader';
import PriceChart     from '../components/PriceChart';
import StatsBar       from '../components/StatsBar';
import ActivityFeed   from '../components/ActivityFeed';
import SentimentPanel from '../components/SentimentPanel';
import MLVolatilityPanel from '../components/MLVolatilityPanel';
import MLSignalPanel     from '../components/MLSignalPanel';
import MarketRegimePanel from '../components/MarketRegimePanel';
import AlertToast     from '../components/AlertToast';

function DataBootstrap() {
  useSocket();
  useStockData();
  return null;
}

// Mobile tab panel state — which panel is visible on narrow screens
const MOBILE_TABS = [
  { id: 'chart',     label: 'Chart'     },
  { id: 'watchlist', label: 'Watchlist' },
  { id: 'activity',  label: 'Activity'  },
  { id: 'sentiment', label: 'Sentiment' },
  { id: 'markets',   label: 'Markets'   },
  { id: 'ml',        label: 'ML'        },
];

const ML_API_BASE = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5001';

export default function DashboardPage() {
  const [mobileTab, setMobileTab] = useState('chart');
  const { state } = useTradingContext();
  const { selectedSymbol } = state;

  // ── ML prediction state ───────────────────────────────────────────────────
  const [mlData, setMlData] = useState(null);
  const [mlLoading, setMlLoading] = useState(false);

  useEffect(() => {
    if (!selectedSymbol) return;
    let cancelled = false;

    async function fetchML() {
      setMlLoading(true);
      try {
        const res = await fetch(`${ML_API_BASE}/api/ml/predictions/${selectedSymbol}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (!cancelled) setMlData(json);
      } catch (err) {
        console.warn('[DashboardPage] ML fetch failed:', err.message);
        if (!cancelled) setMlData({ volatility: null, signal: null, regime: null, mlOffline: true });
      } finally {
        if (!cancelled) setMlLoading(false);
      }
    }

    fetchML();
    return () => { cancelled = true; };
  }, [selectedSymbol]);

  useKeyboardShortcuts({
    onOpenSearch: () => window.dispatchEvent(new CustomEvent('tradenova:search')),
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2 }}
      style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}
    >
      <DataBootstrap />
      <Navbar />
      <TickerBar />

      {/* ── Desktop 3-column layout ───────────────────────────────────────── */}
      <div className="dashboard-desktop" style={{ display: 'flex', flex: 1, minHeight: 0 }}>

        {/* Left sidebar */}
        <div style={{
          width: 215, flexShrink: 0,
          background: 'var(--surf)',
          borderRight: '1px solid var(--border)',
          display: 'flex', flexDirection: 'column',
          overflowY: 'auto',
        }}>
          <WidgetBoundary name="Watchlist">
            <Watchlist />
          </WidgetBoundary>
          <WidgetBoundary name="Market Status">
            <MarketStatus />
          </WidgetBoundary>
        </div>

        {/* Center */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0 }}>
          <WidgetBoundary name="Stock Header">
            <StockHeader />
          </WidgetBoundary>
          <WidgetBoundary name="Price Chart">
            <PriceChart />
          </WidgetBoundary>
          <WidgetBoundary name="Stats Bar">
            <StatsBar />
          </WidgetBoundary>
        </div>

        {/* Right panel */}
        <div style={{
          width: 178, flexShrink: 0,
          background: 'var(--surf)',
          borderLeft: '1px solid var(--border)',
          display: 'flex', flexDirection: 'column',
          overflowY: 'auto',
        }}>
          <WidgetBoundary name="ML Volatility">
            <MLVolatilityPanel
              symbol={selectedSymbol}
              data={mlData?.volatility}
              isLoading={mlLoading}
            />
          </WidgetBoundary>
          <WidgetBoundary name="ML Signal">
            <MLSignalPanel
              symbol={selectedSymbol}
              data={mlData?.signal}
              isLoading={mlLoading}
            />
          </WidgetBoundary>
          <WidgetBoundary name="Market Regime">
            <MarketRegimePanel
              data={mlData?.regime}
              isLoading={mlLoading}
            />
          </WidgetBoundary>
          <WidgetBoundary name="Activity Feed">
            <ActivityFeed />
          </WidgetBoundary>
          <WidgetBoundary name="Sentiment">
            <SentimentPanel />
          </WidgetBoundary>
        </div>
      </div>

      {/* ── Mobile single-column layout ───────────────────────────────────── */}
      <div className="dashboard-mobile" style={{ display: 'none', flex: 1, flexDirection: 'column', minHeight: 0, paddingBottom: 56 }}>
        <WidgetBoundary name="Stock Header">
          <StockHeader />
        </WidgetBoundary>

        {mobileTab === 'chart' && (
          <>
            <div style={{ height: 220, flexShrink: 0 }}>
              <WidgetBoundary name="Price Chart">
                <PriceChart />
              </WidgetBoundary>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0 }}>
              <WidgetBoundary name="Stats Bar">
                <StatsBar />
              </WidgetBoundary>
            </div>
          </>
        )}
        {mobileTab === 'watchlist' && (
          <div style={{ flex: 1, overflowY: 'auto', background: 'var(--surf)' }}>
            <WidgetBoundary name="Watchlist">
              <Watchlist />
            </WidgetBoundary>
          </div>
        )}
        {mobileTab === 'activity' && (
          <div style={{ flex: 1, overflowY: 'auto', background: 'var(--surf)' }}>
            <WidgetBoundary name="Activity Feed">
              <ActivityFeed />
            </WidgetBoundary>
          </div>
        )}
        {mobileTab === 'sentiment' && (
          <div style={{ flex: 1, overflowY: 'auto', background: 'var(--surf)' }}>
            <WidgetBoundary name="Sentiment">
              <SentimentPanel />
            </WidgetBoundary>
          </div>
        )}
        {mobileTab === 'markets' && (
          <div style={{ flex: 1, overflowY: 'auto', background: 'var(--surf)' }}>
            <WidgetBoundary name="Market Status">
              <MarketStatus />
            </WidgetBoundary>
          </div>
        )}
        {mobileTab === 'ml' && (
          <div style={{ flex: 1, overflowY: 'auto', background: 'var(--surf)' }}>
            <WidgetBoundary name="ML Volatility">
              <MLVolatilityPanel symbol={selectedSymbol} data={mlData?.volatility} isLoading={mlLoading} />
            </WidgetBoundary>
            <WidgetBoundary name="ML Signal">
              <MLSignalPanel symbol={selectedSymbol} data={mlData?.signal} isLoading={mlLoading} />
            </WidgetBoundary>
            <WidgetBoundary name="Market Regime">
              <MarketRegimePanel data={mlData?.regime} isLoading={mlLoading} />
            </WidgetBoundary>
          </div>
        )}

        {/* Bottom tab bar */}
        <div style={{
          position: 'fixed', bottom: 0, left: 0, right: 0,
          height: 56,
          background: 'var(--surf)',
          borderTop: '1px solid var(--border)',
          display: 'flex',
          zIndex: 400,
        }}>
          {MOBILE_TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => setMobileTab(tab.id)}
              style={{
                flex: 1, border: 'none', background: 'none', cursor: 'pointer',
                fontSize: 10,
                color: mobileTab === tab.id ? 'var(--accent)' : 'var(--t3)',
                fontWeight: mobileTab === tab.id ? 600 : 400,
                display: 'flex', flexDirection: 'column', alignItems: 'center',
                justifyContent: 'center', gap: 2,
              }}
            >
              <span style={{ fontSize: 9 }}>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      <AlertToast />

      <style>{`
        @media (max-width: 768px) {
          .dashboard-desktop { display: none !important; }
          .dashboard-mobile  { display: flex !important; }
        }
      `}</style>
    </motion.div>
  );
}
