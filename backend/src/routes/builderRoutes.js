const express = require('express');
const axios = require('axios');
const router = express.Router();

const ML_BASE = process.env.ML_SERVICE_URL || 'http://localhost:8000';

router.get('/universe', async (req, res, next) => {
  try {
    const { data } = await axios.get(`${ML_BASE}/builder/universe`);
    res.json(data);
  } catch (err) {
    if (err.response) {
      return res.status(err.response.status).json(err.response.data);
    }
    next(err);
  }
});

router.post('/score', async (req, res, next) => {
  try {
    const { data } = await axios.post(`${ML_BASE}/builder/score`, req.body);
    res.json(data);
  } catch (err) {
    if (err.response) {
      return res.status(err.response.status).json(err.response.data);
    }
    next(err);
  }
});

router.post('/suggest', async (req, res, next) => {
  try {
    const { data } = await axios.post(`${ML_BASE}/builder/suggest`, req.body);
    res.json(data);
  } catch (err) {
    if (err.response) {
      return res.status(err.response.status).json(err.response.data);
    }
    next(err);
  }
});

router.post('/frontier', async (req, res, next) => {
  try {
    const { data } = await axios.post(`${ML_BASE}/builder/frontier`, req.body);
    res.json(data);
  } catch (err) {
    if (err.response) {
      return res.status(err.response.status).json(err.response.data);
    }
    next(err);
  }
});

router.post('/backtest', async (req, res, next) => {
  try {
    const { data } = await axios.post(`${ML_BASE}/builder/backtest`, req.body);
    res.json(data);
  } catch (err) {
    if (err.response) {
      return res.status(err.response.status).json(err.response.data);
    }
    next(err);
  }
});

router.get('/preload', async (req, res, next) => {
  try {
    const { data } = await axios.get(`${ML_BASE}/builder/preload`);
    res.json(data);
  } catch (err) {
    if (err.response) {
      return res.status(err.response.status).json(err.response.data);
    }
    next(err);
  }
});

module.exports = router;
