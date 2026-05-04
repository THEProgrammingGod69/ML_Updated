/**
 * src/routes/arenaRoutes.js - Live Signal Arena proxy.
 *
 * Mounts at: /api/ml/arena
 */

const express = require('express');
const { predictArenaSignals } = require('../services/mlBridge');

const router = express.Router();

// POST /api/ml/arena/predict - run all arena classifiers
router.post('/predict', async (req, res) => {
  try {
    const result = await predictArenaSignals(req.body);

    if (result?.error) {
      return res.status(503).json(result);
    }

    return res.json(result);
  } catch (err) {
    const status = err.response?.status || 500;
    const message = err.response?.data?.detail ||
                    err.response?.data?.error ||
                    'Signal arena service unavailable';

    console.error('[arenaRoutes] /predict error:', message);
    return res.status(status).json({ error: message });
  }
});

module.exports = router;
