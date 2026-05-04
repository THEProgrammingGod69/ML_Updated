/**
 * src/routes/backtestRoutes.js - ML strategy backtest proxy.
 *
 * Mounts at: /api/ml
 */

const express = require('express');
const { runMLBacktest } = require('../services/mlBridge');

const router = express.Router();

// POST /api/ml/backtest - run Python ML strategy backtest
router.post('/backtest', async (req, res) => {
  try {
    const result = await runMLBacktest(req.body);

    if (result?.error) {
      return res.status(503).json(result);
    }

    return res.json(result);
  } catch (err) {
    const status = err.response?.status || 500;
    const message = err.response?.data?.detail ||
                    err.response?.data?.error ||
                    'ML backtest service unavailable';

    console.error('[backtestRoutes] /backtest error:', message);
    return res.status(status).json({ error: message });
  }
});

module.exports = router;
