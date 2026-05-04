/**
 * src/routes/mlRoutes.js — ML Prediction Routes
 *
 * Mounts at: /api/ml (see app.js)
 *
 * Proxies requests to the Python ML microservice via mlBridge.
 * No auth required — predictions are public.
 */

const express = require('express');
const { getMLPredictions, getMLMetrics } = require('../services/mlBridge');

const router = express.Router();

// GET /api/ml/predictions/:symbol — get all ML predictions for a stock
router.get('/predictions/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    const result = await getMLPredictions(symbol, {});
    res.json(result);
  } catch (err) {
    console.error('[mlRoutes] /predictions error:', err.message);
    res.status(500).json({ error: 'ML service unavailable' });
  }
});

// GET /api/ml/metrics — get training metrics for all models
router.get('/metrics', async (req, res) => {
  try {
    const metrics = await getMLMetrics();
    if (!metrics) {
      return res.status(503).json({ error: 'ML metrics unavailable' });
    }
    res.json(metrics);
  } catch (err) {
    console.error('[mlRoutes] /metrics error:', err.message);
    res.status(500).json({ error: 'ML service unavailable' });
  }
});

module.exports = router;
