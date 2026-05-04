/**
 * src/services/arenaService.js - Live Signal Arena tick integration.
 *
 * Converts recent price ticks into lightweight technical features, calls the
 * ML arena endpoint on a per-symbol debounce, and emits ml_arena_update.
 */

const { predictArenaSignals } = require('./mlBridge');

const DEBOUNCE_MS = 5000;
const MAX_HISTORY = 80;
const histories = new Map();
const lastCallAt = new Map();

function mean(values) {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function std(values) {
  if (values.length < 2) return 0;
  const avg = mean(values);
  const variance = mean(values.map(value => (value - avg) ** 2));
  return Math.sqrt(variance);
}

function ema(values, period) {
  if (!values.length) return 0;
  const alpha = 2 / (period + 1);
  return values.reduce((prev, value, idx) => (
    idx === 0 ? value : value * alpha + prev * (1 - alpha)
  ), values[0]);
}

function rsi(prices, period = 14) {
  if (prices.length < 2) return 50;
  const changes = [];
  for (let i = Math.max(1, prices.length - period); i < prices.length; i++) {
    changes.push(prices[i] - prices[i - 1]);
  }
  const gains = changes.filter(change => change > 0);
  const losses = changes.filter(change => change < 0).map(Math.abs);
  const avgGain = mean(gains);
  const avgLoss = mean(losses);
  if (avgLoss === 0) return avgGain > 0 ? 70 : 50;
  const rs = avgGain / avgLoss;
  return 100 - (100 / (1 + rs));
}

function pctChange(current, previous) {
  if (!previous || previous === 0) return 0;
  return (current - previous) / previous;
}

function movementCode(current, previous) {
  const change = pctChange(current, previous);
  if (change > 0.0002) return 1;
  if (change < -0.0002) return -1;
  return 0;
}

function buildFeatures(symbol, history) {
  const prices = history.map(item => item.price);
  const volumes = history.map(item => item.volume || 0);
  const latest = prices[prices.length - 1];
  const previous = prices[prices.length - 2] || latest;
  const fifthPrevious = prices[Math.max(0, prices.length - 6)] || latest;
  const recent20 = prices.slice(-20);
  const recentReturns = [];

  for (let i = Math.max(1, prices.length - 20); i < prices.length; i++) {
    recentReturns.push(pctChange(prices[i], prices[i - 1]));
  }

  const ema12 = ema(prices.slice(-26), 12);
  const ema26 = ema(prices.slice(-26), 26);
  const macd = ema12 - ema26;
  const macdSignal = macd * 0.8;
  const sma20 = mean(recent20) || latest;
  const ema20 = ema(recent20, 20) || latest;
  const volatility20d = std(recentReturns) || 0.015;
  const atr14 = mean(
    prices.slice(-14).map((price, idx, arr) => (
      idx === 0 ? Math.abs(price - previous) : Math.abs(price - arr[idx - 1])
    ))
  ) || Math.max(latest * 0.01, 1);
  const volumeAvg = mean(volumes.slice(-20)) || 1;
  const latestVolume = volumes[volumes.length - 1] || volumeAvg;

  return {
    symbol,
    RSI_14: Number(rsi(prices).toFixed(4)),
    MACD: Number(macd.toFixed(6)),
    MACD_signal: Number(macdSignal.toFixed(6)),
    BB_width: Number(((4 * volatility20d * latest) / Math.max(latest, 1)).toFixed(6)),
    ATR_14: Number(atr14.toFixed(4)),
    SMA_20: Number(sma20.toFixed(4)),
    EMA_20: Number(ema20.toFixed(4)),
    volume_ratio: Number((latestVolume / volumeAvg).toFixed(4)),
    return_1d: Number(pctChange(latest, previous).toFixed(6)),
    return_5d: Number(pctChange(latest, fifthPrevious).toFixed(6)),
    volatility_20d: Number(volatility20d.toFixed(6)),
  };
}

async function handleArenaTick(io, tick) {
  const symbol = String(tick.symbol || '').toUpperCase();
  if (!symbol || !Number.isFinite(Number(tick.price))) return;

  const history = histories.get(symbol) || [];
  const previousPrice = history.length ? history[history.length - 1].price : Number(tick.price);
  const updatedHistory = [
    ...history,
    {
      price: Number(tick.price),
      volume: Number(tick.volume || 0),
      tick_time: tick.tick_time || new Date().toISOString(),
    },
  ].slice(-MAX_HISTORY);

  histories.set(symbol, updatedHistory);

  const now = Date.now();
  if ((lastCallAt.get(symbol) || 0) + DEBOUNCE_MS > now) return;
  lastCallAt.set(symbol, now);

  try {
    const features = buildFeatures(symbol, updatedHistory);
    const result = await predictArenaSignals(features);
    if (result?.error) {
      console.warn('[arenaService] Arena prediction unavailable:', result.error);
      return;
    }

    io.to(symbol).emit('ml_arena_update', {
      ...result,
      actual_movement: movementCode(Number(tick.price), previousPrice),
      price: Number(tick.price),
      tick_time: tick.tick_time || new Date().toISOString(),
      features: features,
    });
  } catch (err) {
    console.error('[arenaService] prediction error:', err.message);
  }
}

module.exports = { handleArenaTick };
