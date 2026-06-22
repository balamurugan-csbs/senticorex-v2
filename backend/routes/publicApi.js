// routes/publicApi.js — Public REST API for external developers
const router = require('express').Router();
const { apiKeyAuth } = require('../middleware/auth');
const { analyzeText } = require('../services/groqService');
const { insertAnalysis, getStats } = require('../models/db');
const { v4: uuidv4 } = require('uuid');

// POST /api/v1/analyze  — text analysis via API key
router.post('/analyze', apiKeyAuth, async (req, res) => {
  try {
    const { text, language } = req.body;
    if (!text?.trim()) return res.status(400).json({ success: false, message: 'text field is required.' });
    if (text.length > 5000) return res.status(400).json({ success: false, message: 'Text too long. Max 5000 characters.' });

    const data = await analyzeText(text, language || 'English');
    const record = {
      id: uuidv4(), user_id: req.user.id, type: 'text',
      input_text: text.slice(0, 500), ui_lang: language || 'English',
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
      insight: data.insight || null, insight_localized: data.insight_localized || null, recommendation: '{}'
    };
    insertAnalysis(record);

    // Return clean response for API consumers
    res.json({
      success: true,
      data: {
        sentiment:    data.primary_sentiment,
        emoji:        data.primary_emoji,
        confidence:   data.confidence,
        is_sarcastic: data.is_sarcastic,
        language:     data.detected_language,
        insight:      data.insight,
        emotions:     data.emotion_breakdown,
        tags:         data.sentiment_tags?.map(t => t.label) || []
      },
      usage: {
        calls_today: (req.apiKey.calls_today || 0) + 1,
        daily_limit: 100
      }
    });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// GET /api/v1/stats  — usage stats via API key
router.get('/stats', apiKeyAuth, (req, res) => {
  const stats = getStats(req.user.id);
  res.json({ success: true, data: stats, usage: { calls_today: req.apiKey.calls_today, daily_limit: 100 } });
});

module.exports = router;
