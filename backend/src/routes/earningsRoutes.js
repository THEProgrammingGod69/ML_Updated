const express = require('express');
const axios = require('axios');
const router = express.Router();

const ML_BASE = process.env.ML_SERVICE_URL || 'http://localhost:8000';

router.get('/:symbol', async (req, res, next) => {
  try {
    const symbol = req.params.symbol.toUpperCase();
    const { data } = await axios.get(`${ML_BASE}/earnings/predict/${symbol}`);
    res.json(data);
  } catch (err) {
    if (err.response) {
      return res.status(err.response.status).json(err.response.data);
    }
    next(err);
  }
});
router.get('/history/:symbol', async (req, res, next) => {
  try {
    const symbol = req.params.symbol.toUpperCase();
    const { data } = await axios.get(`${ML_BASE}/earnings/history/${symbol}`);
    res.json(data);
  } catch (err) {
    if (err.response) {
      return res.status(err.response.status).json(err.response.data);
    }
    next(err);
  }
});

router.post('/train/:symbol', async (req, res, next) => {
  try {
    const symbol = req.params.symbol.toUpperCase();
    const { data } = await axios.post(`${ML_BASE}/earnings/train/${symbol}`);
    res.json(data);
  } catch (err) {
    if (err.response) {
      return res.status(err.response.status).json(err.response.data);
    }
    next(err);
  }
});

module.exports = router;
