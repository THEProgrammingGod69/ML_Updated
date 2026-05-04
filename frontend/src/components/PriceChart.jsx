// src/components/PriceChart.jsx
// Candlestick + volume chart using Recharts ComposedChart.
// Timeframe selector: 1D | 1W | 1M | 3M
// Live tick updates the last candle's close/high/low in place.

import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  ComposedChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine, Cell,
} from 'recharts';
import { useTradingContext } from '../context/TradingContext';
import { SkeletonChart } from './Skeleton';

const TIMEFRAMES = [
  { label: '1D', key: '1D' },
  { label: '1W', key: '1W' },
  { label: '1M', key: '1M' },
  { label: '3M', key: '3M' },
];

/* ── Helpers ─────────────────────────────────────────────────────────────── */
function fmtPrice(n) {
  return '$' + Number(n).toFixed(2);
}
function fmtVol(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000)     return (n / 1_000).toFixed(0) + 'K';
  return String(n);
}
function fmtTime(ts, timeframe) {
  const d = new Date(ts);
  if (timeframe === '1D') return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
  if (timeframe === '1W') return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// Convert flat price history into OHLCV candles based on timeframe
function buildCandles(history, timeframe) {
  if (!history || history.length === 0) return [];

  const minutesPerCandle = timeframe === '1D' ? 1
                         : timeframe === '1W' ? 5
                         : 24 * 60; // 1M and 3M are daily

  const limit = timeframe === '1D' ? 390
              : timeframe === '1W' ? 504
              : timeframe === '1M' ? 30
              : 90;

  // Group ticks into candles by rounding timestamp to candle boundary
  const buckets = new Map();
  const subset  = history.slice(-Math.min(history.length, limit * 3));

  subset.forEach(({ price, timestamp }) => {
    const ms = new Date(timestamp).getTime();
    const boundary = Math.floor(ms / (minutesPerCandle * 60_000)) * (minutesPerCandle * 60_000);
    if (!buckets.has(boundary)) {
      buckets.set(boundary, { open: price, high: price, low: price, close: price, volume: 0, time: new Date(boundary).toISOString() });
    } else {
      const c = buckets.get(boundary);
      c.high  = Math.max(c.high, price);
      c.low   = Math.min(c.low, price);
      c.close = price;
    }
  });

  const candles = Array.from(buckets.values())
    .sort((a, b) => new Date(a.time) - new Date(b.time))
    .slice(-limit);

  // Simulate volume for demo data
  return candles.map(c => ({
    ...c,
    volume: c.volume || Math.floor(Math.random() * 5_000_000) + 500_000,
    // For ComposedChart we need a combined "range" bar for the candle body
    // and a separate property for the wick extent
    priceRange: [Math.min(c.open, c.close), Math.max(c.open, c.close)],
  }));
}

/* ── Custom Candlestick shape ─────────────────────────────────────────────── */
function CandleShape(props) {
  const { x, y, width, height, index, data } = props;
  if (!data || !data[index]) return null;
  const { open, high, low, close } = data[index];
  if (open == null) return null;

  const isUp  = close >= open;
  const color = isUp ? 'var(--green)' : 'var(--red)';

  // Wick coords: the bar's y/height cover the min→max of open/close.
  // We need to draw lines beyond that for the wicks.
  // The yAxis domain maps to the coordinate system via the bar position.
  // Since we're using priceRange=[low,high] as the bar, we can use y/height directly.
  const wickX   = x + width / 2;
  // The bar already spans from low to high (priceRange), so the wick is just the line:
  const bodyWidth  = Math.max(width * 0.7, 2);
  const bodyX      = x + (width - bodyWidth) / 2;

  // y is the top of the bar (high value in chart coordinates), height is bar height
  const barTop    = y;          // corresponds to high
  const barBottom = y + height; // corresponds to low

  // Body position within bar (open/close portion)
  // Since the bar spans high→low, we need to calculate body within
  const range = high - low;
  if (range <= 0) {
    // Doji candle
    return (
      <g>
        <line x1={x} y1={barTop + height / 2} x2={x + width} y2={barTop + height / 2} stroke={color} strokeWidth={1} />
      </g>
    );
  }
  const bodyTopFrac    = (high - Math.max(open, close)) / range;
  const bodyBottomFrac = (high - Math.min(open, close)) / range;
  const bodyTopY       = barTop + bodyTopFrac * height;
  const bodyBottomY    = barTop + bodyBottomFrac * height;
  const bodyH          = Math.max(bodyBottomY - bodyTopY, 1);

  return (
    <g>
      {/* Full wick line (top to bottom of bar = high to low) */}
      <line x1={wickX} y1={barTop}    x2={wickX} y2={barBottom} stroke={color} strokeWidth={1} />
      {/* Body */}
      <rect x={bodyX} y={bodyTopY} width={bodyWidth} height={bodyH} fill={color} opacity={0.9} />
    </g>
  );
}

/* ── Custom Tooltip ───────────────────────────────────────────────────────── */
function CandleTooltip({ active, payload, timeframe }) {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  if (!d) return null;
  const isUp = d.close >= d.open;
  return (
    <div style={{
      background: 'var(--card)', border: '1px solid var(--border)',
      borderRadius: 8, padding: '10px 14px', fontSize: 11,
    }}>
      <div style={{ color: 'var(--t2)', marginBottom: 6, fontSize: 10 }}>
        {fmtTime(d.time, timeframe)}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '3px 12px' }}>
        <span style={{ color: 'var(--t3)' }}>O</span>
        <span style={{ color: 'var(--t1)', fontFamily: 'monospace' }}>{fmtPrice(d.open)}</span>
        <span style={{ color: 'var(--t3)' }}>H</span>
        <span style={{ color: 'var(--green)', fontFamily: 'monospace' }}>{fmtPrice(d.high)}</span>
        <span style={{ color: 'var(--t3)' }}>L</span>
        <span style={{ color: 'var(--red)', fontFamily: 'monospace' }}>{fmtPrice(d.low)}</span>
        <span style={{ color: 'var(--t3)' }}>C</span>
        <span style={{ color: isUp ? 'var(--green)' : 'var(--red)', fontFamily: 'monospace', fontWeight: 700 }}>{fmtPrice(d.close)}</span>
      </div>
      <div style={{ marginTop: 6, color: 'var(--t3)', borderTop: '1px solid var(--border)', paddingTop: 5 }}>
        Vol: {fmtVol(d.volume)}
      </div>
    </div>
  );
}

/* ── Main component ───────────────────────────────────────────────────────── */
export default function PriceChart() {
  const { state } = useTradingContext();
  const stock = state.stocks.find(s => s.symbol === state.selectedSymbol);
  const [timeframe, setTimeframe] = useState('1D');

  const candles = useMemo(() => buildCandles(stock?.history || [], timeframe), [
    stock?.history?.length,
    stock?.symbol,
    timeframe,
  ]);

  // 5 evenly spaced time ticks
  const ticks = useMemo(() => {
    const len = candles.length;
    if (len < 2) return [];
    const indices = [0, Math.floor(len/4), Math.floor(len/2), Math.floor(3*len/4), len-1];
    return indices.map(i => candles[i]?.time).filter(Boolean);
  }, [candles.length, candles[0]?.time, candles[candles.length-1]?.time]);

  const isUp     = (stock?.changePct ?? 0) >= 0;
  const colorHex = isUp ? 'var(--green)' : 'var(--red)';

  if (!stock) return <SkeletonChart />;
  if (candles.length < 2) return <SkeletonChart />;

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: '6px 4px 0 0' }}>

      {/* Timeframe selector */}
      <div style={{ display: 'flex', gap: 4, padding: '0 8px 6px 8px', flexShrink: 0 }}>
        {TIMEFRAMES.map(tf => (
          <button
            key={tf.key}
            onClick={() => setTimeframe(tf.key)}
            style={{
              padding: '3px 10px',
              borderRadius: 4,
              border: 'none',
              cursor: 'pointer',
              fontSize: 11,
              fontWeight: timeframe === tf.key ? 700 : 400,
              background: timeframe === tf.key ? 'var(--accent)' : 'none',
              color: timeframe === tf.key ? '#0e0d0b' : 'var(--t2)',
              transition: 'background 0.15s',
            }}
          >
            {tf.label}
          </button>
        ))}
      </div>

      {/* Candlestick chart (70%) */}
      <div style={{ flex: 7, minHeight: 0 }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={candles} margin={{ top: 4, right: 56, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />

            <XAxis
              dataKey="time"
              ticks={ticks}
              tickFormatter={v => fmtTime(v, timeframe)}
              tick={{ fontSize: 9, fill: 'var(--t3)', fontFamily: 'monospace' }}
              axisLine={false} tickLine={false}
            />

            <YAxis
              yAxisId="price"
              orientation="right"
              domain={['auto', 'auto']}
              tickFormatter={v => `$${Number(v).toFixed(0)}`}
              tick={{ fontSize: 9, fill: 'var(--t3)', fontFamily: 'monospace' }}
              axisLine={false} tickLine={false}
              width={52}
            />

            <Tooltip
              content={<CandleTooltip timeframe={timeframe} />}
              cursor={{ stroke: 'var(--border)', strokeWidth: 1 }}
            />

            {/* Reference line at current price */}
            <ReferenceLine
              yAxisId="price"
              y={stock.price}
              stroke={colorHex}
              strokeDasharray="3 3"
              strokeWidth={0.8}
              label={{
                value: fmtPrice(stock.price),
                position: 'right',
                style: {
                  fontSize: 9, fontFamily: 'monospace',
                  fill: colorHex, fontWeight: 700,
                },
              }}
            />

            {/* Candlestick bars (priceRange = [low, high] for full span) */}
            <Bar
              yAxisId="price"
              dataKey="priceRange"
              shape={(props) => <CandleShape {...props} data={candles} />}
              isAnimationActive={false}
            >
              {candles.map((c, i) => (
                <Cell key={i} fill={c.close >= c.open ? 'var(--green)' : 'var(--red)'} />
              ))}
            </Bar>
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Volume chart (30%) */}
      <div style={{ flex: 3, minHeight: 0 }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={candles} margin={{ top: 0, right: 56, left: 0, bottom: 2 }}>
            <XAxis dataKey="time" hide />
            <YAxis
              yAxisId="vol"
              orientation="left"
              tickFormatter={fmtVol}
              tick={{ fontSize: 9, fill: 'var(--t3)', fontFamily: 'monospace' }}
              axisLine={false} tickLine={false}
              width={45}
            />
            <Bar yAxisId="vol" dataKey="volume" isAnimationActive={false} radius={[1,1,0,0]}>
              {candles.map((c, i) => (
                <Cell key={i} fill={c.close >= c.open ? 'var(--green)' : 'var(--red)'} opacity={0.4} />
              ))}
            </Bar>
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
