// routes/batch.js — Batch Analysis (multi-text + CSV upload)
const router = require('express').Router();
const { v4: uuidv4 } = require('uuid');
const { optionalAuth } = require('../middleware/auth');
const db = require('../models/db');
const { analyzeText } = require('../services/groqService');
const { insertAnalysis } = require('../models/db');

// POST /api/batch  — { texts: ["...", "...", ...] }
router.post('/', optionalAuth, async (req, res) => {
  try {
    const { texts, uiLanguage } = req.body;
    if (!texts || !Array.isArray(texts) || texts.length === 0)
      return res.status(400).json({ success: false, message: 'texts array is required.' });
    if (texts.length > 20)
      return res.status(400).json({ success: false, message: 'Maximum 20 texts per batch.' });

    const jobId = uuidv4();
    db.createBatchJob({ id: jobId, user_id: req.user?.id || null, total: texts.length });

    // Process all in parallel (with concurrency cap of 5)
    const uiLang = uiLanguage || 'English';
    const results = [];
    const chunks = [];
    for (let i = 0; i < texts.length; i += 5) chunks.push(texts.slice(i, i + 5));

    let processed = 0;
    for (const chunk of chunks) {
      const chunkResults = await Promise.all(chunk.map(async (text, idx) => {
        try {
          const data = await analyzeText(text, uiLang);
          const record = {
            id: uuidv4(), user_id: req.user?.id || null, type: 'text',
            input_text: text.slice(0, 500), ui_lang: uiLang,
            primary_sentiment: data.primary_sentiment || 'NEUTRAL',
            primary_sentiment_localized: data.primary_sentiment_localized || data.primary_sentiment,
            primary_emoji: data.primary_emoji || '😐',
            primary_description: data.primary_description || '',
            confidence: data.confidence || 0,
            is_sarcastic: data.is_sarcastic ? 1 : 0,
            sarcasm_note: data.sarcasm_note || null,
            detected_language: data.detected_language || 'English',
            detected_language_code: data.detected_language_code || 'en',
            sentiment_tags: JSON.stringify(data.sentiment_tags || []),
            emotion_breakdown: JSON.stringify(data.emotion_breakdown || []),
            key_signals: JSON.stringify(data.key_signals || []),
            highlighted_signals: JSON.stringify(data.highlighted_signals || []),
            multilang_names: JSON.stringify(data.multilang_names || []),
            insight: data.insight || null,
            insight_localized: data.insight_localized || null,
            recommendation: '{}'
          };
          insertAnalysis(record);
          processed++;
          return { index: idx, text: text.slice(0, 80), success: true, data };
        } catch (err) {
          processed++;
          return { index: idx, text: text.slice(0, 80), success: false, error: err.message };
        }
      }));
      results.push(...chunkResults);
      db.updateBatchJob(jobId, { processed, status: processed === texts.length ? 'done' : 'processing', results: JSON.stringify(results) });
    }

    res.json({ success: true, jobId, total: texts.length, processed, results });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// GET /api/batch/:jobId
router.get('/:jobId', optionalAuth, (req, res) => {
  const job = db.getBatchJob(req.params.jobId);
  if (!job) return res.status(404).json({ success: false, message: 'Job not found.' });
  const results = (() => { try { return JSON.parse(job.results || '[]'); } catch { return []; } })();
  res.json({ success: true, data: { ...job, results } });
});

module.exports = router;
