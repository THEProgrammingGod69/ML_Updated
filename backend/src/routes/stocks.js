/**
 * src/routes/stocks.js — Stock Routes
 *
 * Mounts at: /api/stocks (see app.js)
 *
 * IMPORTANT ORDER:
 *   /market-status must be registered before /:symbol — otherwise Express
 *   would interpret "market-status" as a symbol value.
 */

const express = require('express');
const {
  getAllStocks,
  getStockBySymbol,
  getStockHistory,
  getMarketStatus,
} = require('../controllers/stockController');

const router = express.Router();

// GET /api/stocks
router.get('/', getAllStocks);

// GET /api/stocks/market-status  ← must be before /:symbol
router.get('/market-status', getMarketStatus);

// GET /api/stocks/:symbol
router.get('/:symbol', getStockBySymbol);

// GET /api/stocks/:symbol/history  (query: interval, from, to)
router.get('/:symbol/history', getStockHistory);

module.exports = router;
