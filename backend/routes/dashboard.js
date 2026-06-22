// routes/dashboard.js — Personal Emotion Dashboard
const router = require('express').Router();
const { optionalAuth } = require('../middleware/auth');
const db = require('../models/db');

router.get('/', optionalAuth, (req, res) => {
  const userId = req.user?.id || null;
  const data = db.getDashboardData(userId);
  res.json({ success: true, data });
});

module.exports = router;
