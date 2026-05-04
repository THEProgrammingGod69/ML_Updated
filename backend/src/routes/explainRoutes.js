const express = require('express');
const axios = require('axios');
const router = express.Router();

const ML_BASE = process.env.ML_SERVICE_URL || 'http://localhost:8000';

router.post('/attribution', async (req, res, next) => {
  try {
    const { data } = await axios.post(`${ML_BASE}/explain/attribution`, req.body);
    res.json(data);
  } catch (err) {
    if (err.response) {
      return res.status(err.response.status).json(err.response.data);
    }
    next(err);
  }
});

router.post('/whatif', async (req, res, next) => {
  try {
    const { data } = await axios.post(`${ML_BASE}/explain/whatif`, req.body);
    res.json(data);
  } catch (err) {
    if (err.response) {
      return res.status(err.response.status).json(err.response.data);
    }
    next(err);
  }
});

router.get('/ranges', async (req, res, next) => {
  try {
    const { data } = await axios.get(`${ML_BASE}/explain/ranges`);
    res.json(data);
  } catch (err) {
    if (err.response) {
      return res.status(err.response.status).json(err.response.data);
    }
    next(err);
  }
});

module.exports = router;
