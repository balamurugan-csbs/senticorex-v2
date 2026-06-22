// routes/stats.js
const router = require('express').Router();
const { optionalAuth } = require('../middleware/auth');
const db = require('../models/db');
router.get('/', optionalAuth, (req, res) => res.json({ success: true, data: db.getStats(req.user?.id||null) }));
module.exports = router;
