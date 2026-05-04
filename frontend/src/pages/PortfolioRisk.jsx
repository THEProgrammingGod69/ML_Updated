import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';

import Navbar from '../components/layout/Navbar';
import TickerBar from '../components/TickerBar';
import { SkeletonBlock, SkeletonChart } from '../components/Skeleton';
import { useTradingContext } from '../context/TradingContext';

const API_BASE = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5001';

const PERIODS = [
  { label: '6M', value: '6mo' },
  { label: '1Y', value: '1y' },
];

const RISK_ORDER = {
  'High Correlation Risk': 0,
  'Moderate Risk': 1,
  Diversified: 2,
};

const TIER_COLORS = {
  'High Correlation Risk': 'var(--red)',
  'Moderate Risk': '#c9973a',
  Diversified: 'var(--green)',
};

function pct(value, digits = 1) {
  return `${(Number(value || 0) * 100).toFixed(digits)}%`;
}

function corrText(value) {
  return Number(value || 0).toFixed(2);
}

function pairText(pair) {
  if (!pair?.length) return '--';
  return `${pair[0]} ↔ ${pair[1]}`;
}

function scoreTone(score) {
  if (score > 0.6) return 'positive';
  if (score < 0.4) return 'negative';
  return 'neutral';
}

function MetricCard({ label, value, tone = 'neutral' }) {
  const color = tone === 'positive'
    ? 'var(--green)'
    : tone === 'negative'
      ? 'var(--red)'
      : 'var(--t1)';

  return (
    <div style={styles.statCard}>
      <div style={styles.statLabel}>{label}</div>
      <div style={{ ...styles.statValue, color }}>{value}</div>
    </div>
  );
}

function riskBadgeStyle(tier) {
  const color = TIER_COLORS[tier] || 'var(--t2)';
  return {
    color,
    border: `1px solid ${color}`,
    background: tier === 'Moderate Risk'
      ? 'rgba(201,151,58,0.1)'
      : tier === 'Diversified'
        ? 'rgba(90,158,106,0.1)'
        : 'rgba(185,95,85,0.1)',
  };
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function mix(a, b, t) {
  return Math.round(a + (b - a) * t);
}

function correlationColor(value) {
  const blue = hexToRgb('#3B82F6');
  const gray = hexToRgb('#6B7280');
  const red = hexToRgb('#EF4444');
  const v = Math.max(-1, Math.min(1, Number(value || 0)));

  if (v < 0) {
    const t = v + 1;
    return `rgb(${mix(blue.r, gray.r, t)}, ${mix(blue.g, gray.g, t)}, ${mix(blue.b, gray.b, t)})`;
  }

  return `rgb(${mix(gray.r, red.r, v)}, ${mix(gray.g, red.g, v)}, ${mix(gray.b, red.b, v)})`;
}

function HeatmapTooltip({ tooltip }) {
  if (!tooltip) return null;
  return (
    <div style={{ ...styles.heatmapTooltip, left: tooltip.x, top: tooltip.y }}>
      {tooltip.left} ↔ {tooltip.right}: {corrText(tooltip.value)} correlation
    </div>
  );
}

function CorrelationHeatmap({ symbols, matrix }) {
  const [tooltip, setTooltip] = useState(null);
  const size = 280;
  const labelSize = 44;
  const gridSize = size - labelSize;
  const cellSize = symbols.length ? gridSize / symbols.length : gridSize;

  return (
    <div style={styles.heatmapWrap}>
      <svg viewBox={`0 0 ${size} ${size}`} style={styles.heatmapSvg}>
        {symbols.map((symbol, idx) => (
          <text
            key={`x-${symbol}`}
            x={labelSize + idx * cellSize + cellSize / 2}
            y={labelSize - 10}
            textAnchor="middle"
            fill="var(--t2)"
            fontSize="9"
          >
            {symbol}
          </text>
        ))}

        {symbols.map((symbol, idx) => (
          <text
            key={`y-${symbol}`}
            x={labelSize - 8}
            y={labelSize + idx * cellSize + cellSize / 2 + 3}
            textAnchor="end"
            fill="var(--t2)"
            fontSize="9"
          >
            {symbol}
          </text>
        ))}

        {symbols.map((rowSymbol, row) => (
          symbols.map((colSymbol, col) => {
            const value = matrix?.[row]?.[col] ?? 0;
            return (
              <rect
                key={`${rowSymbol}-${colSymbol}`}
                x={labelSize + col * cellSize}
                y={labelSize + row * cellSize}
                width={cellSize}
                height={cellSize}
                fill={correlationColor(value)}
                stroke="var(--bg)"
                strokeWidth="1"
                onMouseMove={event => {
                  const bounds = event.currentTarget.ownerSVGElement.getBoundingClientRect();
                  setTooltip({
                    left: rowSymbol,
                    right: colSymbol,
                    value,
                    x: event.clientX - bounds.left + 10,
                    y: event.clientY - bounds.top + 10,
                  });
                }}
                onMouseLeave={() => setTooltip(null)}
              />
            );
          })
        ))}
      </svg>
      <HeatmapTooltip tooltip={tooltip} />
      <div style={styles.heatmapLegend}>
        <span style={{ color: '#3B82F6' }}>Negative</span>
        <div style={styles.gradientBar} />
        <span style={{ color: '#EF4444' }}>Positive</span>
      </div>
    </div>
  );
}

function ScatterTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  if (!point) return null;

  return (
    <div style={styles.tooltip}>
      <div style={{ color: 'var(--t1)', fontWeight: 700, marginBottom: 5 }}>{point.symbol}</div>
      <div style={{ color: TIER_COLORS[point.risk_tier], fontSize: 12 }}>{point.risk_tier}</div>
      <div style={{ color: 'var(--t3)', fontSize: 11, marginTop: 6 }}>
        PC1 {Number(point.pc1).toFixed(3)} / PC2 {Number(point.pc2).toFixed(3)}
      </div>
    </div>
  );
}

function ScatterPointLabel(props) {
  const point = props?.payload;
  const x = Number(props?.cx ?? props?.x);
  const y = Number(props?.cy ?? props?.y);

  if (!point?.symbol || !Number.isFinite(x) || !Number.isFinite(y)) {
    return null;
  }

  return (
    <text x={x + 9} y={y + 4} fill="var(--t2)" fontSize={11}>
      {point.symbol}
    </text>
  );
}

function LoadingLayout() {
  return (
    <>
      <div className="risk-stats-grid" style={styles.statsGrid}>
        {[0, 1, 2, 3].map(i => (
          <div key={i} style={styles.statCard}>
            <SkeletonBlock width="90px" height="10px" />
            <SkeletonBlock width="120px" height="22px" style={{ marginTop: 12 }} />
          </div>
        ))}
      </div>
      <div className="risk-chart-grid" style={styles.chartGrid}>
        <section style={styles.panel}><SkeletonChart /></section>
        <section style={styles.panel}><SkeletonChart /></section>
      </div>
      <section style={styles.tableCard}>
        <SkeletonBlock width="170px" height="16px" />
        <SkeletonBlock width="100%" height="180px" style={{ marginTop: 16 }} />
      </section>
    </>
  );
}

export default function PortfolioRisk() {
  const { state } = useTradingContext();
  const availableSymbols = useMemo(() => {
    const watchlist = state.watchlist?.length ? state.watchlist : state.stocks.map(stock => stock.symbol);
    return watchlist
      .map(symbol => state.stocks.find(stock => stock.symbol === symbol) || { symbol, name: symbol })
      .filter(Boolean);
  }, [state.stocks, state.watchlist]);

  const [selectedSymbols, setSelectedSymbols] = useState(() => availableSymbols.map(stock => stock.symbol));
  const [period, setPeriod] = useState('1y');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const selectedSet = useMemo(() => new Set(selectedSymbols), [selectedSymbols]);
  const portfolioStats = result?.portfolio_stats;
  const scatterGroups = useMemo(() => {
    const groups = {
      'High Correlation Risk': [],
      'Moderate Risk': [],
      Diversified: [],
    };
    for (const point of result?.clusters || []) {
      groups[point.risk_tier]?.push(point);
    }
    return groups;
  }, [result]);

  const tableRows = useMemo(() => {
    return [...(result?.symbol_stats || [])].sort((a, b) => {
      const tierDiff = (RISK_ORDER[a.risk_tier] ?? 99) - (RISK_ORDER[b.risk_tier] ?? 99);
      if (tierDiff !== 0) return tierDiff;
      return Number(b.avg_correlation) - Number(a.avg_correlation);
    });
  }, [result]);

  function toggleSymbol(symbol) {
    setSelectedSymbols(current => {
      if (current.includes(symbol)) {
        return current.filter(item => item !== symbol);
      }
      return [...current, symbol];
    });
  }

  async function analyzeRisk() {
    if (selectedSymbols.length < 2) {
      toast.error('Select at least two symbols for portfolio risk analysis.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await fetch(`${API_BASE}/api/ml/risk/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbols: selectedSymbols, period }),
      });
      const data = await response.json();

      if (!response.ok || data.error) {
        throw new Error(data.error || data.detail || `HTTP ${response.status}`);
      }

      setResult(data);
    } catch (err) {
      const message = err.message || 'Risk analysis failed.';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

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
          <header style={styles.header}>
            <div>
              <h1 style={styles.title}>Portfolio Risk Engine</h1>
              <p style={styles.subtitle}>PCA + Clustering analysis of your watchlist</p>
            </div>
            {loading && (
              <div style={styles.loadingPill}>
                <span style={styles.spinner} />
                Analyzing portfolio...
              </div>
            )}
          </header>

          <section className="risk-controls" style={styles.controlsCard}>
            <div style={styles.symbolControl}>
              <div style={styles.controlLabel}>Symbols</div>
              <div style={styles.symbolGrid}>
                {availableSymbols.map(stock => {
                  const active = selectedSet.has(stock.symbol);
                  return (
                    <button
                      key={stock.symbol}
                      type="button"
                      onClick={() => toggleSymbol(stock.symbol)}
                      style={{
                        ...styles.symbolChip,
                        ...(active ? styles.symbolChipActive : null),
                      }}
                    >
                      {stock.symbol}
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={styles.sideControls}>
              <div>
                <div style={styles.controlLabel}>Period</div>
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
              <button type="button" onClick={analyzeRisk} disabled={loading} style={styles.runButton}>
                {loading ? 'Analyzing...' : 'Analyze Portfolio'}
              </button>
            </div>
          </section>

          {error && <div style={styles.errorBox}>{error}</div>}

          {!result && !loading && (
            <section style={styles.placeholder}>
              Select watchlist symbols and click Analyze Portfolio to reveal correlation clusters and diversification risk.
            </section>
          )}

          {loading && <LoadingLayout />}

          {result && !loading && (
            <>
              <section className="risk-stats-grid" style={styles.statsGrid}>
                <MetricCard
                  label="Diversification Score"
                  value={pct(portfolioStats?.diversification_score, 0)}
                  tone={scoreTone(Number(portfolioStats?.diversification_score || 0))}
                />
                <MetricCard
                  label="Avg Correlation"
                  value={corrText(portfolioStats?.avg_pairwise_correlation)}
                />
                <MetricCard
                  label="Most Correlated"
                  value={pairText(portfolioStats?.most_correlated_pair)}
                  tone="negative"
                />
                <MetricCard
                  label="Least Correlated"
                  value={pairText(portfolioStats?.least_correlated_pair)}
                  tone="positive"
                />
              </section>

              <section className="risk-chart-grid" style={styles.chartGrid}>
                <div style={styles.panel}>
                  <div style={styles.panelHeader}>
                    <h2 style={styles.panelTitle}>Correlation Heatmap</h2>
                    <span style={styles.panelMeta}>{result.symbols.length} symbols</span>
                  </div>
                  <CorrelationHeatmap symbols={result.symbols} matrix={result.correlation_matrix} />
                </div>

                <div style={styles.panel}>
                  <div style={styles.panelHeader}>
                    <h2 style={styles.panelTitle}>PCA Cluster Scatter</h2>
                    <span style={styles.panelMeta}>
                      PC1 {pct(result.explained_variance?.[0])} / PC2 {pct(result.explained_variance?.[1])}
                    </span>
                  </div>
                  <div style={{ height: 320 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <ScatterChart margin={{ top: 20, right: 22, bottom: 16, left: 0 }}>
                        <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                        <XAxis
                          type="number"
                          dataKey="pc1"
                          name="PC1"
                          stroke="var(--t3)"
                          tick={{ fill: 'var(--t3)', fontSize: 11 }}
                        />
                        <YAxis
                          type="number"
                          dataKey="pc2"
                          name="PC2"
                          stroke="var(--t3)"
                          tick={{ fill: 'var(--t3)', fontSize: 11 }}
                        />
                        <ZAxis range={[85, 85]} />
                        <Tooltip content={<ScatterTooltip />} />
                        <Legend wrapperStyle={{ color: 'var(--t2)', fontSize: 12 }} />
                        {Object.entries(scatterGroups).filter(([, points]) => points.length > 0).map(([tier, points]) => (
                          <Scatter
                            key={tier}
                            name={tier}
                            data={points}
                            fill={TIER_COLORS[tier]}
                            isAnimationActive={false}
                            label={<ScatterPointLabel />}
                          />
                        ))}
                      </ScatterChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </section>

              <section style={styles.tableCard}>
                <div style={styles.panelHeader}>
                  <h2 style={styles.panelTitle}>Symbol Risk Table</h2>
                  <span style={styles.panelMeta}>Sorted by tier</span>
                </div>

                <div className="table-scroll" style={styles.tableWrap}>
                  <table style={styles.table}>
                    <thead>
                      <tr>
                        {['Symbol', 'Risk Tier', 'Volatility', 'Avg Correlation'].map(head => (
                          <th key={head} style={styles.th}>{head}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {tableRows.map(row => (
                        <tr key={row.symbol} style={styles.tr}>
                          <td style={{ ...styles.td, color: 'var(--t1)', fontWeight: 800 }}>{row.symbol}</td>
                          <td style={styles.td}>
                            <span style={{ ...styles.badge, ...riskBadgeStyle(row.risk_tier) }}>
                              {row.risk_tier}
                            </span>
                          </td>
                          <td style={styles.td}>{pct(row.volatility)}</td>
                          <td style={styles.td}>{corrText(row.avg_correlation)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </div>
      </main>

      <style>{`
        @keyframes riskSpin {
          to { transform: rotate(360deg); }
        }

        @media (max-width: 980px) {
          .risk-stats-grid,
          .risk-chart-grid { grid-template-columns: 1fr 1fr !important; }
        }

        @media (max-width: 760px) {
          .risk-stats-grid,
          .risk-chart-grid { grid-template-columns: 1fr !important; }
          .risk-controls { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </motion.div>
  );
}

const styles = {
  page: {
    flex: 1,
    overflowY: 'auto',
    padding: 24,
    background: 'var(--bg)',
  },
  shell: {
    maxWidth: 1220,
    margin: '0 auto',
    display: 'flex',
    flexDirection: 'column',
    gap: 18,
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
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
    animation: 'riskSpin 800ms linear infinite',
  },
  controlsCard: {
    display: 'grid',
    gridTemplateColumns: '1fr 260px',
    gap: 18,
    background: 'var(--surf)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    padding: 16,
  },
  symbolControl: {
    minWidth: 0,
  },
  controlLabel: {
    color: 'var(--t3)',
    fontSize: 10,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
    fontWeight: 700,
    marginBottom: 10,
  },
  symbolGrid: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 8,
  },
  symbolChip: {
    background: 'var(--card)',
    border: '1px solid var(--border)',
    color: 'var(--t2)',
    borderRadius: 6,
    cursor: 'pointer',
    fontSize: 12,
    fontWeight: 800,
    padding: '8px 11px',
  },
  symbolChipActive: {
    background: 'rgba(201,151,58,0.16)',
    borderColor: 'var(--accent)',
    color: 'var(--accent)',
  },
  sideControls: {
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
  },
  segmented: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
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
    fontWeight: 800,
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
    padding: '11px 16px',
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
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    gap: 12,
  },
  statCard: {
    background: 'var(--surf)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    padding: 16,
    minHeight: 92,
  },
  statLabel: {
    color: 'var(--t3)',
    fontSize: 11,
    marginBottom: 12,
  },
  statValue: {
    color: 'var(--t1)',
    fontSize: 21,
    lineHeight: 1.15,
    fontWeight: 800,
    overflowWrap: 'anywhere',
  },
  chartGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 18,
  },
  panel: {
    background: 'var(--surf)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    padding: 16,
    minHeight: 400,
    position: 'relative',
  },
  panelHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  panelTitle: {
    color: 'var(--t1)',
    fontSize: 16,
    margin: 0,
  },
  panelMeta: {
    color: 'var(--t3)',
    fontSize: 12,
  },
  heatmapWrap: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 14,
  },
  heatmapSvg: {
    width: '100%',
    maxWidth: 360,
    aspectRatio: '1 / 1',
    display: 'block',
  },
  heatmapTooltip: {
    position: 'absolute',
    pointerEvents: 'none',
    background: 'var(--card)',
    border: '1px solid var(--border)',
    borderRadius: 6,
    color: 'var(--t1)',
    fontSize: 12,
    padding: '8px 10px',
    zIndex: 3,
    whiteSpace: 'nowrap',
    boxShadow: '0 8px 24px rgba(0,0,0,0.32)',
  },
  heatmapLegend: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    color: 'var(--t3)',
    fontSize: 11,
    width: 'min(320px, 100%)',
  },
  gradientBar: {
    flex: 1,
    height: 8,
    borderRadius: 8,
    border: '1px solid var(--border)',
    background: 'linear-gradient(90deg, #3B82F6, #6B7280, #EF4444)',
  },
  tooltip: {
    background: 'var(--card)',
    border: '1px solid var(--border)',
    borderRadius: 6,
    padding: 10,
    boxShadow: '0 8px 24px rgba(0,0,0,0.32)',
  },
  tableCard: {
    background: 'var(--surf)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    padding: 16,
  },
  tableWrap: {
    maxHeight: 320,
    overflow: 'auto',
    border: '1px solid var(--border)',
    borderRadius: 6,
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    minWidth: 620,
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
    padding: '12px',
    whiteSpace: 'nowrap',
  },
  badge: {
    display: 'inline-flex',
    alignItems: 'center',
    borderRadius: 999,
    padding: '4px 9px',
    fontSize: 11,
    fontWeight: 800,
  },
};
