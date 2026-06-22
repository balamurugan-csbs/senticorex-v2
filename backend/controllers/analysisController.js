// ============================================================
// controllers/analysisController.js — SentiCore v6
// Handles text, image, and voice analysis with recommendations & alerts
// ============================================================
const { v4: uuidv4 }         = require('uuid');
const { insertAnalysis }      = require('../models/db');
const groq                    = require('../services/groqService');
const { checkAndCreateAlerts } = require('../services/alertEngine');

const stringify = v => typeof v === 'string' ? v : JSON.stringify(v);

async function _analyze(type, groqPromise, req, res) {
  try {
    const uiLang = req.body.uiLanguage || 'English';
    const data   = await groqPromise;

    // Get AI recommendations in parallel
    const recData = await groq.getRecommendations(data.primary_sentiment, data.confidence, uiLang).catch(() => null);

    const record = {
      id:                          uuidv4(),
      user_id:                     req.user?.id || null,
      type,
      input_text:                  req.body.text || req.body.transcript || null,
      ui_lang:                     uiLang,
      primary_sentiment:           data.primary_sentiment           || 'NEUTRAL',
      primary_sentiment_localized: data.primary_sentiment_localized || data.primary_sentiment || 'NEUTRAL',
      primary_emoji:               data.primary_emoji               || '😐',
      primary_description:         data.primary_description         || '',
      confidence:                  data.confidence                  || 0,
      is_sarcastic:                data.is_sarcastic ? 1 : 0,
      sarcasm_note:                data.sarcasm_note                || null,
      detected_language:           data.detected_language           || 'English',
      detected_language_code:      data.detected_language_code      || 'en',
      sentiment_tags:              stringify(data.sentiment_tags)   || '[]',
      emotion_breakdown:           stringify(data.emotion_breakdown) || '[]',
      key_signals:                 stringify(data.key_signals)      || '[]',
      highlighted_signals:         stringify(data.highlighted_signals) || '[]',
      multilang_names:             stringify(data.multilang_names)  || '[]',
      insight:                     data.insight                     || null,
      insight_localized:           data.insight_localized           || null,
      recommendation:              recData ? stringify(recData) : '{}',
    };

    insertAnalysis(record);

    // Check for emotion-pattern alerts (async, non-blocking)
    if (req.user?.id) {
      checkAndCreateAlerts(req.user.id).catch(() => {});
    }

    res.json({
      success: true,
      data: {
        ...data,
        recommendation: recData,
        id: record.id,
      }
    });
  } catch (e) {
    console.error(`[${type.toUpperCase()} ANALYSIS ERROR]`, e.message);
    res.status(500).json({ success: false, message: e.message });
  }
}

const analyzeText  = (req, res) => _analyze('text',  groq.analyzeText(req.body.text, req.body.uiLanguage || 'English'), req, res);
const analyzeImage = (req, res) => _analyze('image', groq.analyzeImage(req.body.imageBase64, req.body.imageMimeType || 'image/jpeg', req.body.uiLanguage || 'English'), req, res);
const analyzeVoice = (req, res) => _analyze('voice', groq.analyzeVoice(req.body.transcript, req.body.recordingLanguage || 'English', req.body.uiLanguage || 'English'), req, res);

module.exports = { analyzeText, analyzeImage, analyzeVoice };
