/**
 * src/routes/riskRoutes.js - Portfolio risk-analysis proxy.
 *
 * Mounts at: /api/ml/risk
 */

const express = require('express');
const { analyzePortfolioRisk } = require('../services/mlBridge');

const router = express.Router();

// POST /api/ml/risk/analyze - run Python portfolio risk analysis
router.post('/analyze', async (req, res) => {
  try {
    const result = await analyzePortfolioRisk(req.body);
    return res.json(result);
  } catch (err) {
    const status = err.response?.status || 500;
    const message = err.response?.data?.detail ||
                    err.response?.data?.error ||
                    'Portfolio risk service unavailable';

    console.error('[riskRoutes] /analyze error:', message);
    return res.status(status).json({ error: message });
  }
});

module.exports = router;
