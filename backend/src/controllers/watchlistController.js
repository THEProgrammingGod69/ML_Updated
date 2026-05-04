/**
 * src/controllers/watchlistController.js — Watchlist REST Handlers
 *
 * Responsibility:
 *   - addToWatchlist    POST   /api/watchlist       (auth required)
 *   - getWatchlist      GET    /api/watchlist       (auth required)
 *   - removeFromWatchlist DELETE /api/watchlist/:symbol (auth required)
 *
 * All handlers use req.user (attached by auth middleware).
 * Queries Supabase tables: watchlist, watchlist_details (view).
 */

const { supabaseAdmin } = require('../config/supabase');

// ── POST /api/watchlist ───────────────────────────────────────────────────────
const addToWatchlist = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { symbol } = req.body;

    if (!symbol || typeof symbol !== 'string') {
      return res.status(400).json({ success: false, error: 'symbol is required' });
    }

    const upperSymbol = symbol.toUpperCase();

    // Prevent duplicates — upsert or check first
    const { data: existing } = await supabaseAdmin
      .from('watchlist')
      .select('id')
      .eq('user_id', userId)
      .eq('symbol', upperSymbol)
      .single();

    if (existing) {
      return res.status(409).json({
        success: false,
        error: `${upperSymbol} is already in your watchlist`,
      });
    }

    const { data, error } = await supabaseAdmin
      .from('watchlist')
      .insert({ user_id: userId, symbol: upperSymbol })
      .select()
      .single();

    if (error) throw new Error(error.message);

    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/watchlist ────────────────────────────────────────────────────────
const getWatchlist = async (req, res, next) => {
  try {
    const userId = req.user.id;

    // Use the pre-built view that joins watchlist with latest prices
    const { data, error } = await supabaseAdmin
      .from('watchlist_details')
      .select('*')
      .eq('user_id', userId)
      .order('added_at', { ascending: false });

    if (error) throw new Error(error.message);

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

// ── DELETE /api/watchlist/:symbol ─────────────────────────────────────────────
const removeFromWatchlist = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const symbol = req.params.symbol.toUpperCase();

    const { error, count } = await supabaseAdmin
      .from('watchlist')
      .delete({ count: 'exact' })
      .eq('user_id', userId)
      .eq('symbol', symbol);

    if (error) throw new Error(error.message);

    if (count === 0) {
      return res.status(404).json({
        success: false,
        error: `${symbol} not found in your watchlist`,
      });
    }

    res.json({ success: true, message: `${symbol} removed from watchlist` });
  } catch (err) {
    next(err);
  }
};

module.exports = { addToWatchlist, getWatchlist, removeFromWatchlist };
