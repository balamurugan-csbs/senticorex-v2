// routes/alerts.js — Emotion-based smart alerts
const router = require('express').Router();
const { requireAuth } = require('../middleware/auth');
const db = require('../models/db');

router.get('/', requireAuth, (req, res) => {
  const alerts = db.getAlerts(req.user.id);
  res.json({ success: true, data: alerts, unread: alerts.filter(a => !a.is_read).length });
});

router.patch('/:id/read', requireAuth, (req, res) => {
  db.markAlertRead(req.params.id, req.user.id);
  res.json({ success: true });
});

router.patch('/read-all', requireAuth, (req, res) => {
  const alerts = db.getAlerts(req.user.id);
  alerts.forEach(a => db.markAlertRead(a.id, req.user.id));
  res.json({ success: true });
});

module.exports = router;
