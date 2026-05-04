const express = require('express');
const router = express.Router();
const axios = require('axios');

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:8000';

router.post('/train/:symbol', async (req, res, next) => {
  try {
    const { symbol } = req.params;
    const response = await axios.post(`${ML_SERVICE_URL}/anomaly/train/${symbol}`);
    res.json(response.data);
  } catch (error) {
    if (error.response) {
      res.status(error.response.status).json(error.response.data);
    } else {
      next(error);
    }
  }
});

router.get('/history/:symbol', async (req, res, next) => {
  try {
    const { symbol } = req.params;
    const response = await axios.get(`${ML_SERVICE_URL}/anomaly/history/${symbol}`);
    res.json(response.data);
  } catch (error) {
    if (error.response) {
      res.status(error.response.status).json(error.response.data);
    } else {
      next(error);
    }
  }
});

router.post('/detect', async (req, res, next) => {
  try {
    const response = await axios.post(`${ML_SERVICE_URL}/anomaly/detect`, req.body);
    res.json(response.data);
  } catch (error) {
    if (error.response) {
      res.status(error.response.status).json(error.response.data);
    } else {
      next(error);
    }
  }
});

module.exports = router;
