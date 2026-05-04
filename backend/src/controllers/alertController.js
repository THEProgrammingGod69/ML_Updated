/**
 * src/controllers/alertController.js — Price Alert REST Handlers
 *
 * Responsibility:
 *   - createAlert      POST   /api/alerts          (auth required)
 *   - getUserAlerts    GET    /api/alerts          (auth required)
 *   - deleteAlert      DELETE /api/alerts/:id      (auth required)
 *   - triggerAlert     PATCH  /api/alerts/:id/trigger (internal use)
 *
 * Delegates business logic to alertService.
 */

const alertService = require('../services/alertService');

// ── POST /api/alerts ──────────────────────────────────────────────────────────
const createAlert = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { symbol, target_price, alert_type } = req.body;

    // Basic validation
    if (!symbol || target_price == null || !alert_type) {
      return res.status(400).json({
        success: false,
        error: 'symbol, target_price, and alert_type are required',
      });
    }

    if (!['above', 'below'].includes(alert_type)) {
      return res.status(400).json({
        success: false,
        error: "alert_type must be 'above' or 'below'",
      });
    }

    const numericPrice = parseFloat(target_price);
    if (isNaN(numericPrice) || numericPrice <= 0) {
      return res.status(400).json({
        success: false,
        error: 'target_price must be a positive number',
      });
    }

    const data = await alertService.createAlert(userId, {
      symbol,
      target_price: numericPrice,
      alert_type,
    });

    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/alerts ───────────────────────────────────────────────────────────
const getUserAlerts = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const data   = await alertService.getAlertsByUser(userId);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

// ── DELETE /api/alerts/:id ────────────────────────────────────────────────────
const deleteAlert = async (req, res, next) => {
  try {
    const userId  = req.user.id;
    const alertId = req.params.id;

    const deleted = await alertService.deleteAlert(alertId, userId);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Alert not found or does not belong to you',
      });
    }

    res.json({ success: true, message: 'Alert deleted' });
  } catch (err) {
    next(err);
  }
};

// ── PATCH /api/alerts/:id/trigger ─────────────────────────────────────────────
// Internal — used by automated systems or admin tooling to manually trigger an alert
const triggerAlert = async (req, res, next) => {
  try {
    const alertId = req.params.id;
    await alertService.markTriggered(alertId);
    res.json({ success: true, message: `Alert ${alertId} marked as triggered` });
  } catch (err) {
    next(err);
  }
};

module.exports = { createAlert, getUserAlerts, deleteAlert, triggerAlert };
