/**
 * src/services/alertService.js — Price Alert Check & Trigger Logic
 *
 * Responsibility:
 *   - checkAlerts(symbol, price)    — Called on every tick; evaluates all active
 *                                     alerts for the symbol and triggers matches
 *   - getAlertsByUser(userId)       — Fetch active (non-triggered) alerts for a user
 *   - createAlert(userId, data)     — Insert a new price alert
 *   - deleteAlert(alertId, userId)  — Delete alert (ownership check included)
 *   - markTriggered(alertId)        — Mark an alert as triggered with timestamp
 *
 * Uses supabaseAdmin so checks run outside any user JWT context.
 * Socket.io "alert:triggered" events are emitted via the stored io reference.
 *
 * DB Schema (price_alerts):
 *   stock_id   INT  FK → stocks(id)   (NOT a symbol column)
 *   condition  VARCHAR  'above' | 'below'  (NOT alert_type)
 *   is_active  BOOLEAN  true = pending, false = triggered  (NOT is_triggered)
 */

const { supabaseAdmin } = require('../config/supabase');

// io reference is injected once by socketServer after initialisation
let ioRef = null;

function setIo(io) {
  ioRef = io;
}

/**
 * checkAlerts(symbol, price)
 * Evaluate all active alerts for this symbol and fire any that match.
 */
async function checkAlerts(symbol, price) {
  // Resolve symbol → stock_id first
  const { data: stock, error: stockErr } = await supabaseAdmin
    .from('stocks')
    .select('id')
    .eq('symbol', symbol.toUpperCase())
    .single();

  if (stockErr || !stock) return; // Unknown symbol, skip silently

  // Fetch all active (non-triggered) alerts for this stock
  const { data: alerts, error } = await supabaseAdmin
    .from('price_alerts')
    .select('*')
    .eq('stock_id', stock.id)
    .eq('is_active', true);

  if (error) {
    console.error('[alertService] Failed to fetch alerts:', error.message);
    return;
  }

  if (!alerts || alerts.length === 0) return;

  for (const alert of alerts) {
    const shouldTrigger =
      (alert.condition === 'above' && price >= alert.target_price) ||
      (alert.condition === 'below' && price <= alert.target_price);

    if (!shouldTrigger) continue;

    // Mark as triggered in DB
    await markTriggered(alert.id);

    // Emit Socket.io event to the user's personal room
    if (ioRef) {
      ioRef.to(`user:${alert.user_id}`).emit('alert:triggered', {
        alertId:    alert.id,
        symbol,
        price,
        targetPrice: alert.target_price,
        alertType:   alert.condition,
      });
    }

    console.log(
      `[alertService] Alert ${alert.id} triggered for user ${alert.user_id} — ${symbol} ${alert.condition} ${alert.target_price} (current: ${price})`
    );
  }
}

/**
 * getAlertsByUser(userId) → array of alerts with stock symbol joined
 */
async function getAlertsByUser(userId) {
  const { data, error } = await supabaseAdmin
    .from('price_alerts')
    .select('*, stocks(symbol, name)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return data;
}

/**
 * createAlert(userId, { symbol, target_price, alert_type })
 * Accepts symbol from the controller, resolves it to stock_id for insertion.
 * Maps alert_type → condition to match DB schema.
 */
async function createAlert(userId, { symbol, target_price, alert_type }) {
  // Resolve symbol → stock_id
  const { data: stock, error: stockErr } = await supabaseAdmin
    .from('stocks')
    .select('id')
    .eq('symbol', symbol.toUpperCase())
    .single();

  if (stockErr || !stock) {
    throw new Error(`Unknown stock symbol: ${symbol}`);
  }

  const { data, error } = await supabaseAdmin
    .from('price_alerts')
    .insert({
      user_id:     userId,
      stock_id:    stock.id,
      target_price,
      condition:   alert_type,  // DB column is 'condition', not 'alert_type'
      is_active:   true,
    })
    .select('*, stocks(symbol, name)')
    .single();

  if (error) throw new Error(error.message);
  return data;
}

/**
 * deleteAlert(alertId, userId)
 * Only deletes if the alert belongs to the given user (ownership check).
 */
async function deleteAlert(alertId, userId) {
  const { error, count } = await supabaseAdmin
    .from('price_alerts')
    .delete({ count: 'exact' })
    .eq('id', alertId)
    .eq('user_id', userId);

  if (error) throw new Error(error.message);
  return count > 0;
}

/**
 * markTriggered(alertId)
 * Internal — sets is_active = false and records triggered_at timestamp.
 */
async function markTriggered(alertId) {
  const { error } = await supabaseAdmin
    .from('price_alerts')
    .update({
      is_active:    false,
      triggered_at: new Date().toISOString(),
    })
    .eq('id', alertId);

  if (error) {
    console.error(`[alertService] Failed to mark alert ${alertId} as triggered:`, error.message);
  }
}

module.exports = {
  setIo,
  checkAlerts,
  getAlertsByUser,
  createAlert,
  deleteAlert,
  markTriggered,
};
