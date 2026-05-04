/**
 * src/services/mlBridge.js — ML Microservice Bridge
 *
 * Responsibility:
 *   - getMLPredictions(symbol, indicators) — fetch volatility, signal, and
 *     regime predictions from the Python ML service in parallel.
 *   - getMLMetrics()                       — fetch training metrics JSON.
 *
 * If the ML service is offline or unreachable, all functions degrade
 * gracefully: predictions return null values with mlOffline = true,
 * and metrics returns null.
 *
 * Uses axios (already in backend/package.json dependencies).
 */

const axios = require('axios');

const ML_BASE = process.env.ML_SERVICE_URL || 'http://localhost:8000';

// Default indicator values — used when a field is missing from the input
const DEFAULT_INDICATORS = {
  RSI_14:         50,
  MACD:           0,
  MACD_signal:    0,
  BB_width:       0.05,
  ATR_14:         2.0,
  SMA_20:         0,
  EMA_20:         0,
  volume_ratio:   1.0,
  return_1d:      0,
  return_5d:      0,
  volatility_20d: 0.015,
};

/**
 * getMLPredictions(symbol, indicators)
 *
 * Makes three parallel POST requests to the ML service and returns a
 * unified result object.  If any request fails (ML service down, network
 * error, etc.), returns null values with mlOffline = true.
 *
 * @param {string}  symbol      — stock ticker, e.g. "AAPL"
 * @param {Object}  indicators  — partial or full indicator object
 * @returns {Promise<Object>}   — { volatility, signal, regime, mlOffline }
 */
async function getMLPredictions(symbol, indicators = {}) {
  const merged = { symbol, ...DEFAULT_INDICATORS, ...indicators };

  try {
    const [volRes, sigRes, regRes] = await Promise.all([
      axios.post(`${ML_BASE}/predict/volatility`, merged),
      axios.post(`${ML_BASE}/predict/signal`,     merged),
      axios.post(`${ML_BASE}/predict/regime`,      merged),
    ]);

    return {
      volatility: volRes.data,
      signal:     sigRes.data,
      regime:     regRes.data,
      mlOffline:  false,
    };
  } catch (err) {
    console.error('[mlBridge] ML service unreachable:', err.message);
    return {
      volatility: null,
      signal:     null,
      regime:     null,
      mlOffline:  true,
    };
  }
}

/**
 * getMLMetrics()
 *
 * Fetches training metrics (MSE, MAE, R², accuracy, F1, etc.) from the
 * ML service's /metrics endpoint.
 *
 * @returns {Promise<Object|null>} — metrics JSON or null on error
 */
async function getMLMetrics() {
  try {
    const { data } = await axios.get(`${ML_BASE}/metrics`);
    return data;
  } catch (err) {
    console.error('[mlBridge] Failed to fetch ML metrics:', err.message);
    return null;
  }
}

/**
 * runMLBacktest(payload)
 *
 * Proxies a strategy backtest request to the Python ML service.
 *
 * @param {Object} payload
 * @param {string} payload.symbol
 * @param {string} payload.period
 * @param {number} payload.initial_capital
 * @returns {Promise<Object>}
 */
async function runMLBacktest(payload) {
  const { data } = await axios.post(`${ML_BASE}/backtest`, payload);
  return data;
}

/**
 * analyzePortfolioRisk(payload)
 *
 * Proxies a portfolio risk-analysis request to the Python ML service.
 *
 * @param {Object} payload
 * @param {string[]} payload.symbols
 * @param {string} payload.period
 * @returns {Promise<Object>}
 */
async function analyzePortfolioRisk(payload) {
  const { data } = await axios.post(`${ML_BASE}/risk/analyze`, payload);
  return data;
}

/**
 * predictArenaSignals(payload)
 *
 * Runs all four arena classifiers through the Python ML service.
 *
 * @param {Object} payload
 * @returns {Promise<Object>}
 */
async function predictArenaSignals(payload) {
  const { data } = await axios.post(`${ML_BASE}/arena/predict`, payload);
  return data;
}

module.exports = {
  getMLPredictions,
  getMLMetrics,
  runMLBacktest,
  analyzePortfolioRisk,
  predictArenaSignals,
};
