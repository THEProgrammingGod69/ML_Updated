/**
 * src/config/finnhub.js — Finnhub Configuration & Constants
 *
 * Responsibility:
 *   - Centralises all Finnhub-related constants so they can be imported
 *     anywhere without re-reading `process.env`
 *   - Validates the API key exists at startup
 */

const path = require('path');

require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const FINNHUB_API_KEY = process.env.FINNHUB_API_KEY;

if (!FINNHUB_API_KEY) {
  throw new Error('FINNHUB_API_KEY is not set. Check your .env file.');
}

module.exports = {
  // WebSocket endpoint for real-time trades
  FINNHUB_WS_URL: `wss://ws.finnhub.io?token=${FINNHUB_API_KEY}`,

  // REST base URL for quote / candle / company endpoints
  FINNHUB_REST_URL: 'https://finnhub.io/api/v1',

  // API key for REST Authorization header
  FINNHUB_API_KEY,

  // Free-tier limit: max 50 symbols subscribed at once
  MAX_SYMBOLS: 50,

  // Reconnect backoff config (ms)
  RECONNECT_BASE_DELAY: 1_000,   // 1 second
  RECONNECT_MAX_DELAY:  30_000,  // 30 seconds
};
