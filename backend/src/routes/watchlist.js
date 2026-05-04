/**
 * src/routes/watchlist.js — Watchlist Routes
 *
 * Mounts at: /api/watchlist (see app.js)
 * All routes are protected by the auth middleware.
 */

const express = require('express');
const auth    = require('../middleware/auth');
const {
  addToWatchlist,
  getWatchlist,
  removeFromWatchlist,
} = require('../controllers/watchlistController');

const router = express.Router();

// Apply auth to all watchlist routes
router.use(auth);

// POST   /api/watchlist          — add stock to watchlist
router.post('/', addToWatchlist);

// GET    /api/watchlist          — get user's watchlist
router.get('/', getWatchlist);

// DELETE /api/watchlist/:symbol  — remove stock from watchlist
router.delete('/:symbol', removeFromWatchlist);

module.exports = router;
