/**
 * src/app.js — Express Application
 *
 * Responsibility:
 *   - Creates and configures the Express application
 *   - Mounts security middleware (helmet, cors, rate-limit)
 *   - Registers all API route groups under /api
 *   - Attaches the global error-handling middleware last
 *
 * NOTE: This file does NOT call app.listen(); that is done in server.js
 *       so Socket.io can share the same HTTP server instance.
 */

const express      = require('express');
const cors         = require('cors');
const helmet       = require('helmet');
const morgan       = require('morgan');
const rateLimit    = require('express-rate-limit');

const stockRoutes     = require('./routes/stocks');
const watchlistRoutes = require('./routes/watchlist');
const alertRoutes     = require('./routes/alerts');
const mlRoutes        = require('./routes/mlRoutes');
const backtestRoutes  = require('./routes/backtestRoutes');
const riskRoutes      = require('./routes/riskRoutes');
const arenaRoutes     = require('./routes/arenaRoutes');
const earningsRoutes  = require('./routes/earningsRoutes');
const explainRoutes   = require('./routes/explainRoutes');
const builderRoutes   = require('./routes/builderRoutes');
const errorHandler    = require('./middleware/errorHandler');
const { supabaseAdmin } = require('./config/supabase');

const app = express();

// ── Security headers ─────────────────────────────────────────────────────────
app.use(helmet());

// ── CORS ──────────────────────────────────────────────────────────────────────
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:3000',
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));

// ── Body parsing ──────────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Request logging ───────────────────────────────────────────────────────────
app.use(morgan('dev'));

// ── Global rate limiting: 100 req / 15 min per IP ────────────────────────────
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many requests, please try again later.' },
});
app.use('/api', limiter);

// ── API Routes ────────────────────────────────────────────────────────────────
// NOTE: /health is registered in server.js after this app module loads,
// giving it access to Supabase uptime data.
app.use('/api/stocks',    stockRoutes);
app.use('/api/watchlist', watchlistRoutes);
app.use('/api/alerts',    alertRoutes);
app.use('/api/ml',        mlRoutes);
app.use('/api/ml',        backtestRoutes);
app.use('/api/ml/risk',   riskRoutes);
app.use('/api/ml/arena',  arenaRoutes);
app.use('/api/ml/earnings', earningsRoutes);
app.use('/api/ml/explain', explainRoutes);
app.use('/api/ml/builder', builderRoutes);
app.use('/api/ml/anomaly', require('./routes/anomalyRoutes'));

// ── Health ──────────────────────────────────────────────────────────────────
app.get('/health', async (_req, res) => {
  const uptime = process.uptime();

  try {
    const { count } = await supabaseAdmin
      .from('stocks')
      .select('id', { count: 'exact', head: true });

    res.json({
      status: 'ok',
      uptime: Math.floor(uptime),
      timestamp: new Date().toISOString(),
      database: count !== null ? 'connected' : 'error',
      finnhub: process.env.FINNHUB_API_KEY ? 'configured' : 'missing-key',
      version: process.env.npm_package_version || '1.0.0',
    });
  } catch {
    res.json({
      status: 'ok',
      uptime: Math.floor(uptime),
      timestamp: new Date().toISOString(),
      database: 'error',
      finnhub: process.env.FINNHUB_API_KEY ? 'configured' : 'missing-key',
      version: process.env.npm_package_version || '1.0.0',
    });
  }
});

// ── 404 handler ───────────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ success: false, error: 'Route not found' });
});

// ── Global error handler (must be last) ──────────────────────────────────────
app.use(errorHandler);

module.exports = app;
