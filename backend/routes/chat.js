// routes/chat.js — Emotion-Aware EmoBot Chatbot
const router = require('express').Router();
const { v4: uuidv4 } = require('uuid');
const { optionalAuth } = require('../middleware/auth');
const db = require('../models/db');
const { chatWithBot } = require('../services/groqService');

// POST /api/chat  — { sessionId, message, detectedEmotion }
router.post('/', optionalAuth, async (req, res) => {
  try {
    const { message, detectedEmotion } = req.body;
    let { sessionId } = req.body;
    if (!message?.trim()) return res.status(400).json({ success: false, message: 'message is required.' });

    // Load or create session
    if (!sessionId) sessionId = uuidv4();
    const existing = db.getChatSession(sessionId);
    const messages = existing ? (() => { try { return JSON.parse(existing.messages); } catch { return []; } })() : [];

    // Get bot response
    const reply = await chatWithBot(messages, message.trim(), detectedEmotion || 'Unknown');

    // Append to history
    const updatedMessages = [
      ...messages,
      { role: 'user',      content: message.trim(),  ts: new Date().toISOString() },
      { role: 'assistant', content: reply,            ts: new Date().toISOString() }
    ].slice(-30); // keep last 30 messages

    db.upsertChatSession(sessionId, req.user?.id || null, updatedMessages);
    res.json({ success: true, sessionId, reply, messages: updatedMessages });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// GET /api/chat/:sessionId — fetch history
router.get('/:sessionId', optionalAuth, (req, res) => {
  const session = db.getChatSession(req.params.sessionId);
  if (!session) return res.json({ success: true, messages: [] });
  const messages = (() => { try { return JSON.parse(session.messages); } catch { return []; } })();
  res.json({ success: true, messages });
});

// DELETE /api/chat/:sessionId
router.delete('/:sessionId', optionalAuth, (req, res) => {
  db.upsertChatSession(req.params.sessionId, req.user?.id || null, []);
  res.json({ success: true, message: 'Chat cleared.' });
});

module.exports = router;
