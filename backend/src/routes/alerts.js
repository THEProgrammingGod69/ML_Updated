/**
 * src/routes/alerts.js — Price Alert Routes
 *
 * Mounts at: /api/alerts (see app.js)
 *
 * Auth is required on all user-facing routes.
 * PATCH /:id/trigger is intended for internal/admin use — can optionally be
 * protected with a service secret check if required in production.
 */

const express = require('express');
const auth    = require('../middleware/auth');
const {
  createAlert,
  getUserAlerts,
  deleteAlert,
  triggerAlert,
} = require('../controllers/alertController');

const router = express.Router();

// POST   /api/alerts             — create a new price alert (auth required)
router.post('/', auth, createAlert);

// GET    /api/alerts             — get all alerts for the authenticated user
router.get('/', auth, getUserAlerts);

// DELETE /api/alerts/:id         — delete alert by id (auth required, ownership checked)
router.delete('/:id', auth, deleteAlert);

// PATCH  /api/alerts/:id/trigger — mark alert as triggered (internal use)
router.patch('/:id/trigger', triggerAlert);

module.exports = router;
