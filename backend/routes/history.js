// routes/history.js
const router = require('express').Router();
const { optionalAuth } = require('../middleware/auth');
const db = require('../models/db');

const parse   = s => { try { return JSON.parse(s); } catch { return []; } };
const hydrate = e => e ? {
  ...e,
  sentiment_tags:      parse(e.sentiment_tags),
  emotion_breakdown:   parse(e.emotion_breakdown),
  key_signals:         parse(e.key_signals),
  highlighted_signals: parse(e.highlighted_signals),
  multilang_names:     parse(e.multilang_names),
  recommendation:      (() => { try { return JSON.parse(e.recommendation || '{}'); } catch { return {}; } })(),
  is_sarcastic:        !!e.is_sarcastic
} : null;

router.get('/',     optionalAuth, (req, res) => {
  const items = db.getAllAnalyses({ limit: parseInt(req.query.limit)||50, offset: parseInt(req.query.offset)||0, type: req.query.type||null, userId: req.user?.id||null });
  res.json({ success: true, data: items.map(hydrate), count: items.length });
});
router.get('/:id',    optionalAuth, (req, res) => { const item = db.getAnalysisById(req.params.id); if (!item) return res.status(404).json({ success: false, message: 'Not found' }); res.json({ success: true, data: hydrate(item) }); });
router.delete('/:id', optionalAuth, (req, res) => { db.deleteAnalysisById(req.params.id); res.json({ success: true }); });
router.delete('/',    optionalAuth, (req, res) => { db.deleteAllAnalyses(req.user?.id||null); res.json({ success: true, message: 'Cleared' }); });

module.exports = router;
