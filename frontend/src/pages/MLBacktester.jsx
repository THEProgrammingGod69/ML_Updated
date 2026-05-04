import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import Navbar from '../components/layout/Navbar';
import TickerBar from '../components/TickerBar';
import { SkeletonBlock, SkeletonChart } from '../components/Skeleton';
import { useTradingContext } from '../context/TradingContext';

const API_BASE = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5001';

const PERIODS = [
  { label: '6M', value: '6mo' },
  { label: '1Y', value: '1y' },
  { label: '2Y', value: '2y' },
];

function formatMoney(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(Number(value || 0));
}

function formatPct(value) {
  const number = Number(value || 0);
  return `${number >= 0 ? '+' : ''}${number.toFixed(2)}%`;
}

function formatDate(value) {
  if (!value) return '--';
  return new Date(value).toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
}

function formatAxisDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('en-US', {
    month: 'short',
    year: '2-digit',
  });
}

function MetricCard({ label, value, tone = 'neutral' }) {
  const color = tone === 'positive'
    ? 'var(--green)'
    : tone === 'negative'
      ? 'var(--red)'
      : tone === 'muted'
        ? 'var(--t2)'
        : 'var(--t1)';

  return (
    <div style={styles.metricCard}>
      <div style={styles.metricLabel}>{label}</div>
      <div style={{ ...styles.metricValue, color }}>{value}</div>
    </div>
  );
}

function LoadingMetrics() {
  return (
    <div className="backtest-metrics-grid" style={styles.metricsGrid}>
      {[0, 1, 2, 3, 4].map(i => (
        <div key={i} style={styles.metricCard}>
          <SkeletonBlock width="82px" height="10px" />
          <SkeletonBlock width="96px" height="24px" style={{ marginTop: 12 }} />
        </div>
      ))}
    </div>
  );
}

function BacktestTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;

  return (
    <div style={styles.tooltip}>
      <div style={{ color: 'var(--t2)', fontSize: 11, marginBottom: 8 }}>
        {formatDate(label)}
      </div>
      {payload.map(item => (
        <div key={item.dataKey} style={{ display: 'flex', gap: 10, justifyContent: 'space-between', minWidth: 170 }}>
          <span style={{ color: item.color, fontSize: 12 }}>{item.name}</span>
          <span style={{ color: 'var(--t1)', fontSize: 12, fontWeight: 600 }}>
            {formatMoney(item.value)}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function MLBacktester() {
  const { state } = useTradingContext();
  const symbols = useMemo(() => {
    const watchlist = state.watchlist?.length ? state.watchlist : state.stocks.map(stock => stock.symbol);
    return watchlist
      .map(symbol => state.stocks.find(stock => stock.symbol === symbol) || { symbol, name: symbol })
      .filter(Boolean);
  }, [state.stocks, state.watchlist]);

  const [symbol, setSymbol] = useState(state.selectedSymbol || 'AAPL');
  const [period, setPeriod] = useState('1y');
  const [capital, setCapital] = useState(10000);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const metrics = result?.metrics;
  const chartData = result?.portfolio_curve || [];
  const trades = result?.trades || [];

  async function runBacktest() {
    const initialCapital = Number(capital);
    if (!symbol) {
      toast.error('Select a symbol first.');
      return;
    }
    if (!Number.isFinite(initialCapital) || initialCapital <= 0) {
      toast.error('Capital must be greater than zero.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await fetch(`${API_BASE}/api/ml/backtest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symbol,
          period,
          initial_capital: initialCapital,
        }),
      });

      const data = await response.json();
      if (!response.ok || data.error) {
        throw new Error(data.error || data.detail || `HTTP ${response.status}`);
      }

      setResult(data);
    } catch (err) {
      const message = err.message || 'Backtest failed.';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  const strategyTone = Number(metrics?.total_return_pct || 0) >= 0 ? 'positive' : 'negative';
  const sharpeTone = Number(metrics?.sharpe_ratio || 0) > 1 ? 'positive' : Number(metrics?.sharpe_ratio || 0) < 0 ? 'negative' : 'neutral';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2 }}
      style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: 'var(--bg)' }}
    >
      <Navbar />
      <TickerBar />

      <main style={styles.page}>
        <div style={styles.shell}>
          <div style={styles.headerRow}>
            <div>
              <h1 style={styles.title}>ML Strategy Backtester</h1>
              <p style={styles.subtitle}>Run the trained classifier over historical candles and compare it against buy-and-hold.</p>
            </div>
            {loading && (
              <div style={styles.loadingPill}>
                <span style={styles.spinner} />
                Running backtest...
              </div>
            )}
          </div>

          <section className="backtest-controls" style={styles.controlsCard}>
            <label style={styles.controlGroup}>
              <span style={styles.controlLabel}>Symbol</span>
              <select value={symbol} onChange={event => setSymbol(event.target.value)} style={styles.select}>
                {symbols.map(stock => (
                  <option key={stock.symbol} value={stock.symbol}>
                    {stock.symbol} - {stock.name}
                  </option>
                ))}
              </select>
            </label>

            <div style={styles.controlGroup}>
              <span style={styles.controlLabel}>Period</span>
              <div style={styles.segmented}>
                {PERIODS.map(option => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setPeriod(option.value)}
                    style={{
                      ...styles.periodButton,
                      ...(period === option.value ? styles.periodButtonActive : null),
                    }}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <label style={styles.controlGroup}>
              <span style={styles.controlLabel}>Capital</span>
              <input
                type="number"
                min="100"
                step="100"
                value={capital}
                onChange={event => setCapital(event.target.value)}
                style={styles.input}
              />
            </label>

            <button type="button" onClick={runBacktest} disabled={loading} style={styles.runButton}>
              {loading ? 'Running...' : 'Run Backtest'}
            </button>
          </section>

          {error && <div style={styles.errorBox}>{error}</div>}

          {!result && !loading && (
            <section style={styles.placeholder}>
              Select a symbol and click Run Backtest to simulate the ML strategy on historical data.
            </section>
          )}

          {loading && (
            <>
              <LoadingMetrics />
              <section style={styles.chartCard}>
                <SkeletonChart />
              </section>
            </>
          )}

          {result && !loading && (
            <>
              <section className="backtest-metrics-grid" style={styles.metricsGrid}>
                <MetricCard
                  label="ML Strategy Return"
                  value={formatPct(metrics?.total_return_pct)}
                  tone={strategyTone}
                />
                <MetricCard
                  label="Buy & Hold Return"
                  value={formatPct(metrics?.buy_hold_return_pct)}
                  tone="muted"
                />
                <MetricCard
                  label="Sharpe Ratio"
                  value={Number(metrics?.sharpe_ratio || 0).toFixed(3)}
                  tone={sharpeTone}
                />
                <MetricCard
                  label="Win Rate"
                  value={`${Number(metrics?.win_rate_pct || 0).toFixed(2)}%`}
                  tone="neutral"
                />
                <MetricCard
                  label="Max Drawdown"
                  value={`${Number(metrics?.max_drawdown_pct || 0).toFixed(2)}%`}
                  tone="negative"
                />
              </section>

              <section style={styles.chartCard}>
                <ResponsiveContainer width="100%" height={350}>
                  <LineChart data={chartData} margin={{ top: 14, right: 22, left: 6, bottom: 8 }}>
                    <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="date"
                      stroke="var(--t3)"
                      tick={{ fill: 'var(--t3)', fontSize: 11 }}
                      tickFormatter={formatAxisDate}
                      minTickGap={32}
                    />
                    <YAxis
                      stroke="var(--t3)"
                      tick={{ fill: 'var(--t3)', fontSize: 11 }}
                      tickFormatter={value => `$${Math.round(value).toLocaleString('en-US')}`}
                      width={72}
                    />
                    <Tooltip content={<BacktestTooltip />} />
                    <Legend
                      verticalAlign="top"
                      align="right"
                      wrapperStyle={{ color: 'var(--t2)', fontSize: 12, paddingBottom: 8 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="value"
                      name="ML Strategy"
                      dot={false}
                      stroke="var(--green)"
                      strokeWidth={2}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="buy_hold"
                      name="Buy & Hold"
                      dot={false}
                      stroke="var(--t2)"
                      strokeWidth={1.5}
                      strokeDasharray="6 5"
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </section>

              <section style={styles.tradeCard}>
                <div style={styles.tradeHeader}>
                  <h2 style={styles.tradeTitle}>Trade History ({metrics?.total_trades || 0} trades)</h2>
                  <span style={styles.tradeMeta}>{symbol} / {PERIODS.find(item => item.value === period)?.label}</span>
                </div>

                {trades.length === 0 ? (
                  <div style={styles.emptyTrades}>No completed trades in this period</div>
                ) : (
                  <div className="table-scroll" style={styles.tableWrap}>
                    <table style={styles.table}>
                      <thead>
                        <tr>
                          {['#', 'Buy Date', 'Buy Price', 'Sell Date', 'Sell Price', 'P&L', 'P&L%'].map(head => (
                            <th key={head} style={styles.th}>{head}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {trades.map((trade, index) => {
                          const positive = Number(trade.pnl) >= 0;
                          return (
                            <tr key={`${trade.buy_date}-${trade.sell_date}-${index}`} style={styles.tr}>
                              <td style={styles.td}>{index + 1}</td>
                              <td style={styles.td}>{formatDate(trade.buy_date)}</td>
                              <td style={styles.td}>{formatMoney(trade.buy_price)}</td>
                              <td style={styles.td}>{formatDate(trade.sell_date)}</td>
                              <td style={styles.td}>{formatMoney(trade.sell_price)}</td>
                              <td style={{ ...styles.td, color: positive ? 'var(--green)' : 'var(--red)', fontWeight: 700 }}>
                                {formatMoney(trade.pnl)}
                              </td>
                              <td style={{ ...styles.td, color: positive ? 'var(--green)' : 'var(--red)', fontWeight: 700 }}>
                                {formatPct(trade.pnl_pct)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </main>

      <style>{`
        @keyframes backtestSpin {
          to { transform: rotate(360deg); }
        }

        @media (max-width: 980px) {
          .backtest-metrics-grid { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
          .backtest-controls { grid-template-columns: 1fr 1fr !important; }
        }

        @media (max-width: 640px) {
          .backtest-metrics-grid,
          .backtest-controls { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </motion.div>
  );
}

const styles = {
  page: {
    flex: 1,
    overflowY: 'auto',
    padding: '24px',
    background: 'var(--bg)',
  },
  shell: {
    maxWidth: 1220,
    margin: '0 auto',
    display: 'flex',
    flexDirection: 'column',
    gap: 18,
  },
  headerRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  title: {
    color: 'var(--t1)',
    fontSize: 24,
    lineHeight: 1.2,
    margin: 0,
  },
  subtitle: {
    color: 'var(--t3)',
    fontSize: 13,
    margin: '6px 0 0',
  },
  loadingPill: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    color: 'var(--t2)',
    background: 'var(--card)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    padding: '8px 12px',
    fontSize: 12,
    whiteSpace: 'nowrap',
  },
  spinner: {
    width: 14,
    height: 14,
    border: '2px solid var(--border)',
    borderTopColor: 'var(--accent)',
    borderRadius: '50%',
    animation: 'backtestSpin 800ms linear infinite',
  },
  controlsCard: {
    display: 'grid',
    gridTemplateColumns: '1.2fr 1fr 1fr auto',
    gap: 14,
    alignItems: 'end',
    background: 'var(--surf)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    padding: 16,
  },
  controlGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    minWidth: 0,
  },
  controlLabel: {
    color: 'var(--t3)',
    fontSize: 10,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
    fontWeight: 700,
  },
  select: {
    width: '100%',
    background: 'var(--card)',
    border: '1px solid var(--border)',
    color: 'var(--t1)',
    borderRadius: 6,
    padding: '10px 12px',
    fontSize: 13,
    outline: 'none',
  },
  input: {
    width: '100%',
    background: 'var(--card)',
    border: '1px solid var(--border)',
    color: 'var(--t1)',
    borderRadius: 6,
    padding: '10px 12px',
    fontSize: 13,
    outline: 'none',
  },
  segmented: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    background: 'var(--card)',
    border: '1px solid var(--border)',
    borderRadius: 6,
    overflow: 'hidden',
  },
  periodButton: {
    border: 'none',
    borderRight: '1px solid var(--border)',
    background: 'transparent',
    color: 'var(--t2)',
    cursor: 'pointer',
    padding: '10px 12px',
    fontSize: 12,
    fontWeight: 700,
  },
  periodButtonActive: {
    background: 'rgba(201,151,58,0.16)',
    color: 'var(--accent)',
  },
  runButton: {
    background: 'var(--accent)',
    border: '1px solid var(--accent)',
    color: '#0e0d0b',
    borderRadius: 6,
    cursor: 'pointer',
    fontSize: 13,
    fontWeight: 800,
    padding: '10px 18px',
    minHeight: 39,
    whiteSpace: 'nowrap',
  },
  errorBox: {
    background: 'rgba(185,95,85,0.12)',
    border: '1px solid rgba(185,95,85,0.35)',
    color: 'var(--red)',
    borderRadius: 8,
    padding: '12px 14px',
    fontSize: 13,
  },
  placeholder: {
    background: 'var(--surf)',
    border: '1px dashed var(--border)',
    borderRadius: 8,
    color: 'var(--t2)',
    padding: '42px 20px',
    textAlign: 'center',
    fontSize: 14,
  },
  metricsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
    gap: 12,
  },
  metricCard: {
    background: 'var(--surf)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    padding: 16,
    minHeight: 92,
  },
  metricLabel: {
    color: 'var(--t3)',
    fontSize: 11,
    marginBottom: 12,
  },
  metricValue: {
    fontSize: 22,
    lineHeight: 1.1,
    fontWeight: 800,
  },
  chartCard: {
    height: 390,
    background: 'var(--surf)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    padding: '18px 14px 10px',
  },
  tooltip: {
    background: 'var(--card)',
    border: '1px solid var(--border)',
    borderRadius: 6,
    padding: 10,
    boxShadow: '0 8px 24px rgba(0,0,0,0.32)',
  },
  tradeCard: {
    background: 'var(--surf)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    padding: 16,
  },
  tradeHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 14,
  },
  tradeTitle: {
    color: 'var(--t1)',
    fontSize: 16,
    margin: 0,
  },
  tradeMeta: {
    color: 'var(--t3)',
    fontSize: 12,
  },
  tableWrap: {
    maxHeight: 300,
    overflow: 'auto',
    border: '1px solid var(--border)',
    borderRadius: 6,
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    minWidth: 760,
  },
  th: {
    position: 'sticky',
    top: 0,
    zIndex: 1,
    background: 'var(--card)',
    color: 'var(--t3)',
    fontSize: 10,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
    textAlign: 'left',
    padding: '10px 12px',
    borderBottom: '1px solid var(--border)',
  },
  tr: {
    borderBottom: '1px solid var(--border2)',
  },
  td: {
    color: 'var(--t2)',
    fontSize: 12,
    padding: '11px 12px',
    whiteSpace: 'nowrap',
  },
  emptyTrades: {
    color: 'var(--t3)',
    background: 'var(--card)',
    border: '1px solid var(--border)',
    borderRadius: 6,
    padding: '24px 14px',
    textAlign: 'center',
    fontSize: 13,
  },
};
