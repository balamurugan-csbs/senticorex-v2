// routes/apikeys.js — Public API Key Management
const router = require('express').Router();
const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');
const { requireAuth } = require('../middleware/auth');
const db = require('../models/db');

// GET /api/apikeys — list user's keys
router.get('/', requireAuth, (req, res) => {
  const keys = db.getApiKeysByUser(req.user.id);
  res.json({ success: true, data: keys });
});

// POST /api/apikeys — create new key
router.post('/', requireAuth, (req, res) => {
  const { label } = req.body;
  // Limit to 5 keys per user
  const existing = db.getApiKeysByUser(req.user.id);
  if (existing.length >= 5)
    return res.status(400).json({ success: false, message: 'Maximum 5 API keys per account.' });

  const rawKey  = 'sc_' + crypto.randomBytes(24).toString('hex');
  const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');
  const preview = rawKey.slice(0, 8) + '...' + rawKey.slice(-4);

  db.createApiKey({
    id: uuidv4(), user_id: req.user.id,
    key_hash: keyHash, key_preview: preview,
    label: label || 'My App'
  });

  // Return raw key ONCE — never stored in plain text
  res.json({ success: true, message: 'API key created. Copy it now — it will not be shown again.', apiKey: rawKey, preview });
});

// DELETE /api/apikeys/:id — revoke key
router.delete('/:id', requireAuth, (req, res) => {
  db.revokeApiKey(req.params.id, req.user.id);
  res.json({ success: true, message: 'API key revoked.' });
});

module.exports = router;
