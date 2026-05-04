/**
 * src/services/priceService.js — Tick & History Persistence
 *
 * Responsibility:
 *   - saveTick(tickData)       — Resolve stock_id from symbol, then insert a
 *                                trade tick into the `live_ticks` table.
 *                                Also fires alertService.checkAlerts() for that price.
 *   - getPriceHistory(options) — Query the `price_history` table with optional
 *                                interval, from, and to filters
 *
 * Uses supabaseAdmin (service-role key) so inserts bypass Row Level Security.
 */

const { supabaseAdmin } = require('../config/supabase');
const alertService      = require('./alertService');

// ── In-memory symbol → stock_id cache ────────────────────────────────────────
// Avoids a Supabase SELECT on every single tick for known symbols.
// Populated on first tick per symbol; lives for the process lifetime.
const symbolCache = {}; // { 'AAPL': 'uuid-...', 'TSLA': 'uuid-...' }

async function getStockId(symbol) {
  if (symbolCache[symbol]) return symbolCache[symbol]; // cache hit

  const { data } = await supabaseAdmin
    .from('stocks')
    .select('id')
    .eq('symbol', symbol)
    .single();

  if (data) symbolCache[symbol] = data.id; // populate cache
  return data?.id;
}

/**
 * saveTick({ symbol, price, volume, tick_time })
 * 1. Resolve stock_id from the stocks table using the symbol
 * 2. Insert the tick into live_ticks using stock_id (FK)
 * 3. Fire alert checks asynchronously
 */
async function saveTick({ symbol, price, volume, tick_time }) {
  // Step 1 — Resolve stock_id (cache hit after first tick for this symbol)
  const stockId = await getStockId(symbol);

  if (!stockId) {
    console.warn(`[priceService] Unknown symbol "${symbol}" — skipping tick`);
    return;
  }

  // Step 2 — Insert into live_ticks using the cached stock_id
  const { error } = await supabaseAdmin
    .from('live_ticks')
    .insert({
      stock_id: stockId,
      price,
      volume,
      tick_time,
    });

  if (error) {
    throw new Error(`[priceService] saveTick failed for ${symbol}: ${error.message}`);
  }

  // Step 3 — Asynchronously check if any price alerts should fire
  alertService.checkAlerts(symbol, price).catch(err =>
    console.error('[priceService] checkAlerts error:', err.message)
  );
}

/**
 * getPriceHistory({ symbol, interval, from, to })
 *   - symbol   : required
 *   - interval : optional — e.g. '1D', '1H' (matched against the `interval` column)
 *   - from     : optional ISO timestamp string (inclusive lower bound on `timestamp`)
 *   - to       : optional ISO timestamp string (inclusive upper bound on `timestamp`)
 *
 * Returns array of price_history rows ordered by timestamp ascending.
 */
async function getPriceHistory({ symbol, interval, from, to }) {
  let query = supabaseAdmin
    .from('price_history')
    .select('*')
    .eq('symbol', symbol)
    .order('timestamp', { ascending: true });

  if (interval) query = query.eq('interval', interval);
  if (from)     query = query.gte('timestamp', from);
  if (to)       query = query.lte('timestamp', to);

  const { data, error } = await query;

  if (error) {
    throw new Error(`[priceService] getPriceHistory failed for ${symbol}: ${error.message}`);
  }

  return data;
}

module.exports = { saveTick, getPriceHistory };
