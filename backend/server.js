/**
 * server.js — Application Entry Point
 *
 * Bootstraps HTTP server, attaches Socket.io, initialises Finnhub WebSocket,
 * and handles graceful shutdown + production keep-alive.
 */

require('dotenv').config();

// ── Environment validation (must be first) ────────────────────────────────────
const REQUIRED_ENV = [
  'SUPABASE_URL', 'SUPABASE_SERVICE_KEY',
  'FINNHUB_API_KEY', 'CLIENT_URL',
];
const missing = REQUIRED_ENV.filter(k => !process.env[k]);
if (missing.length > 0) {
  console.error('❌ Missing required environment variables:');
  missing.forEach(k => console.error(`   - ${k}`));
  console.error('Copy .env.example to .env and fill in all values.');
  process.exit(1);
}

const http = require('http');
const app  = require('./src/app');
const { initSocketServer } = require('./src/websocket/socketServer');
const { initFinnhubSocket } = require('./src/services/finnhubService');

const PORT = process.env.PORT || 5000;

// ── Create unified HTTP server ────────────────────────────────────────────────
const server = http.createServer(app);

// ── Attach Socket.io to the same server ──────────────────────────────────────
const io = initSocketServer(server);

// ── Start listening ───────────────────────────────────────────────────────────
server.listen(PORT, () => {
  console.log(`\n🚀  Server running on http://localhost:${PORT}`);
  console.log(`🔌  Socket.io ready on ws://localhost:${PORT}`);

  initFinnhubSocket(io);
  console.log('📈  Finnhub WebSocket client initialised\n');
});

// ── Keep-alive ping (prevents Render free tier spin-down) ────────────────────
if (process.env.NODE_ENV === 'production') {
  const SELF_URL = process.env.RENDER_EXTERNAL_URL ||
                   `http://localhost:${PORT}`;
  setInterval(async () => {
    try {
      await fetch(`${SELF_URL}/health`);
      console.log('Keep-alive ping sent');
    } catch (e) {
      console.warn('Keep-alive failed:', e.message);
    }
  }, 14 * 60 * 1000);
}

// ── Graceful shutdown ─────────────────────────────────────────────────────────
const shutdown = (signal) => {
  console.log(`\n${signal} received — shutting down gracefully…`);
  server.close(() => {
    console.log('HTTP server closed.');
    process.exit(0);
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));
