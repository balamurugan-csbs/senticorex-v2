// routes/export.js — PDF & CSV export
const router = require('express').Router();
const { optionalAuth } = require('../middleware/auth');
const db = require('../models/db');
const { generateCSV, generateHTMLReport } = require('../services/exportService');

const parse   = s => { try { return JSON.parse(s); } catch { return []; } };
const hydrate = e => e ? { ...e, is_sarcastic: !!e.is_sarcastic } : null;

// GET /api/export/csv
router.get('/csv', optionalAuth, (req, res) => {
  try {
    const analyses = db.getAllAnalyses({ limit: 1000, userId: req.user?.id || null }).map(hydrate);
    const csv = generateCSV(analyses);
    const filename = `senticore-export-${new Date().toISOString().slice(0,10)}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send('\uFEFF' + csv); // BOM for Excel UTF-8
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// GET /api/export/pdf  (returns HTML — user can print-to-PDF)
router.get('/pdf', optionalAuth, (req, res) => {
  try {
    const analyses = db.getAllAnalyses({ limit: 500, userId: req.user?.id || null }).map(hydrate);
    const user = req.user ? db.getUserById(req.user.id) : null;
    const html = generateHTMLReport(analyses, user);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

module.exports = router;
