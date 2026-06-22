// ============================================================
// middleware/auth.js — SentiCore v6
// JWT auth + API Key auth
// ============================================================
const jwt    = require('jsonwebtoken');
const crypto = require('crypto');
const { getApiKeyByHash, incrementApiKeyUsage } = require('../models/db');

const SECRET = process.env.JWT_SECRET || 'senticore_jwt_secret_v6_change_me';

// Optional JWT — attaches user if token valid, continues anyway
function optionalAuth(req, res, next) {
  const h = req.headers['authorization'];
  const token = h && h.split(' ')[1];
  if (token) {
    try { req.user = jwt.verify(token, SECRET); } catch {}
  }
  next();
}

// Required JWT — rejects if no valid token
function requireAuth(req, res, next) {
  const h = req.headers['authorization'];
  const token = h && h.split(' ')[1];
  if (!token) return res.status(401).json({ success: false, message: 'Authentication required. Please log in.' });
  try {
    req.user = jwt.verify(token, SECRET);
    next();
  } catch {
    return res.status(401).json({ success: false, message: 'Session expired. Please log in again.' });
  }
}

// API Key auth — for public API access
async function apiKeyAuth(req, res, next) {
  const rawKey = req.headers['x-api-key'] || req.query.api_key;
  if (!rawKey) {
    return res.status(401).json({ success: false, message: 'API key required. Pass it as X-API-Key header or ?api_key= query param.' });
  }

  const hash = crypto.createHash('sha256').update(rawKey).digest('hex');
  const keyRecord = getApiKeyByHash(hash);

  if (!keyRecord) {
    return res.status(403).json({ success: false, message: 'Invalid or revoked API key.' });
  }

  // Rate limit: 100 calls/day per key
  if (keyRecord.calls_today >= 100) {
    return res.status(429).json({ success: false, message: 'Daily API limit (100 calls) reached. Resets at midnight UTC.' });
  }

  incrementApiKeyUsage(keyRecord.id);
  req.apiKey = keyRecord;
  req.user   = { id: keyRecord.user_id };
  next();
}

const signToken = user => jwt.sign(
  { id: user.id, email: user.email, name: user.name },
  SECRET,
  { expiresIn: '7d' }
);

module.exports = { optionalAuth, requireAuth, apiKeyAuth, signToken };
