/**
 * src/controllers/stockController.js — Stock REST Handler
 *
 * Responsibility:
 *   - getAllStocks        GET /api/stocks
 *   - getStockBySymbol   GET /api/stocks/:symbol
 *   - getStockHistory    GET /api/stocks/:symbol/history
 *   - getMarketStatus    GET /api/stocks/market-status
 *
 * Queries Supabase tables: stocks, latest_prices (view), price_history,
 * market_sessions.
 * Uses supabaseAdmin to ensure reads are not blocked by RLS.
 */

const { supabaseAdmin } = require('../config/supabase');
const priceService      = require('../services/priceService');

// ── GET /api/stocks ───────────────────────────────────────────────────────────
const getAllStocks = async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('stocks')
      .select('*')
      .order('symbol', { ascending: true });

    if (error) throw new Error(error.message);

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/stocks/market-status ─────────────────────────────────────────────
// NOTE: This route must be defined BEFORE /:symbol in the router to avoid
//       Express matching "market-status" as a symbol parameter.
const getMarketStatus = async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('market_sessions')
      .select('*');

    if (error) throw new Error(error.message);

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/stocks/:symbol ───────────────────────────────────────────────────
const getStockBySymbol = async (req, res, next) => {
  try {
    const symbol = req.params.symbol.toUpperCase();

    // Get base stock info
    const { data: stock, error: stockErr } = await supabaseAdmin
      .from('stocks')
      .select('*')
      .eq('symbol', symbol)
      .single();

    if (stockErr || !stock) {
      return res.status(404).json({ success: false, error: `Stock '${symbol}' not found` });
    }

    // Get latest price from the view (or fallback to latest live_tick)
    const { data: latestPrice } = await supabaseAdmin
      .from('latest_prices')
      .select('*')
      .eq('symbol', symbol)
      .single();

    res.json({
      success: true,
      data: {
        ...stock,
        latestPrice: latestPrice || null,
      },
    });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/stocks/:symbol/history ──────────────────────────────────────────
// Query params: interval, from, to
const getStockHistory = async (req, res, next) => {
  try {
    const symbol   = req.params.symbol.toUpperCase();
    const { interval, from, to } = req.query;

    const history = await priceService.getPriceHistory({ symbol, interval, from, to });

    res.json({ success: true, data: history });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getAllStocks,
  getStockBySymbol,
  getStockHistory,
  getMarketStatus,
};
