// ============================================================
// models/db.js — SentiCore v6 Database Layer
// Uses sql.js (pure JS SQLite — works on Windows without build tools)
// ============================================================
const path      = require('path');
const fs        = require('fs');
const initSqlJs = require('sql.js');

const DB_PATH = path.join(__dirname, '../../database/senticore.db');
if (!fs.existsSync(path.dirname(DB_PATH))) fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

let db = null;
const save = () => db && fs.writeFileSync(DB_PATH, Buffer.from(db.export()));

async function initDB() {
  const SQL = await initSqlJs();
  db = fs.existsSync(DB_PATH)
    ? new SQL.Database(fs.readFileSync(DB_PATH))
    : new SQL.Database();

  // ── Users ──────────────────────────────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id               TEXT PRIMARY KEY,
    name             TEXT NOT NULL,
    email            TEXT UNIQUE NOT NULL,
    password         TEXT NOT NULL,
    is_verified      INTEGER DEFAULT 0,
    otp_code         TEXT,
    otp_expires      TEXT,
    reset_token      TEXT,
    reset_expires    TEXT,
    created_at       TEXT DEFAULT (datetime('now'))
  )`);

  // ── Analyses (core table, unchanged structure) ─────────────
  db.run(`CREATE TABLE IF NOT EXISTS analyses (
    id                          TEXT PRIMARY KEY,
    user_id                     TEXT,
    type                        TEXT NOT NULL,
    input_text                  TEXT,
    ui_lang                     TEXT DEFAULT 'en',
    primary_sentiment           TEXT NOT NULL,
    primary_sentiment_localized TEXT,
    primary_emoji               TEXT DEFAULT '😐',
    primary_description         TEXT,
    confidence                  INTEGER DEFAULT 0,
    is_sarcastic                INTEGER DEFAULT 0,
    sarcasm_note                TEXT,
    detected_language           TEXT,
    detected_language_code      TEXT,
    sentiment_tags              TEXT DEFAULT '[]',
    emotion_breakdown           TEXT DEFAULT '[]',
    key_signals                 TEXT DEFAULT '[]',
    highlighted_signals         TEXT DEFAULT '[]',
    multilang_names             TEXT DEFAULT '[]',
    insight                     TEXT,
    insight_localized           TEXT,
    recommendation              TEXT DEFAULT '{}',
    created_at                  TEXT DEFAULT (datetime('now'))
  )`);

  // ── API Keys (for Public API) ──────────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS api_keys (
    id           TEXT PRIMARY KEY,
    user_id      TEXT NOT NULL,
    key_hash     TEXT UNIQUE NOT NULL,
    key_preview  TEXT NOT NULL,
    label        TEXT DEFAULT 'My App',
    is_active    INTEGER DEFAULT 1,
    calls_total  INTEGER DEFAULT 0,
    calls_today  INTEGER DEFAULT 0,
    last_used    TEXT,
    last_reset   TEXT DEFAULT (date('now')),
    created_at   TEXT DEFAULT (datetime('now'))
  )`);

  // ── Batch Jobs ─────────────────────────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS batch_jobs (
    id         TEXT PRIMARY KEY,
    user_id    TEXT,
    status     TEXT DEFAULT 'pending',
    total      INTEGER DEFAULT 0,
    processed  INTEGER DEFAULT 0,
    results    TEXT DEFAULT '[]',
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  )`);

  // ── Chat Sessions ──────────────────────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS chat_sessions (
    id         TEXT PRIMARY KEY,
    user_id    TEXT,
    messages   TEXT DEFAULT '[]',
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  )`);

  // ── Alerts ────────────────────────────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS alerts (
    id         TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL,
    type       TEXT NOT NULL,
    message    TEXT NOT NULL,
    is_read    INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  )`);

  save();
  console.log('✅ Database ready:', DB_PATH);
  return db;
}

const toRows = r => {
  if (!r || !r.length) return [];
  const cols = r[0].columns;
  return r[0].values.map(row => {
    const o = {};
    cols.forEach((c, i) => o[c] = row[i]);
    return o;
  });
};

const esc = s => (s || '').toString().replace(/'/g, "''");

// ── User CRUD ─────────────────────────────────────────────────
function createUser(u) {
  if (!db) return;
  db.run(
    `INSERT INTO users (id, name, email, password, is_verified) VALUES (:id, :name, :email, :password, :v)`,
    { ':id': u.id, ':name': u.name, ':email': u.email, ':password': u.password, ':v': u.is_verified || 0 }
  );
  save();
}

function getUserByEmail(email) {
  if (!db) return null;
  return toRows(db.exec(`SELECT * FROM users WHERE email='${esc(email)}' LIMIT 1`))[0] || null;
}

function getUserById(id) {
  if (!db) return null;
  return toRows(db.exec(`SELECT id,name,email,is_verified,created_at FROM users WHERE id='${esc(id)}' LIMIT 1`))[0] || null;
}

function updateUser(id, fields) {
  if (!db) return;
  const sets = Object.entries(fields).map(([k, v]) => `${k}='${esc(v)}'`).join(',');
  db.run(`UPDATE users SET ${sets} WHERE id='${esc(id)}'`);
  save();
}

// ── Analysis CRUD ─────────────────────────────────────────────
function insertAnalysis(a) {
  if (!db) return;
  db.run(
    `INSERT OR REPLACE INTO analyses
      (id, user_id, type, input_text, ui_lang, primary_sentiment, primary_sentiment_localized,
       primary_emoji, primary_description, confidence, is_sarcastic, sarcasm_note,
       detected_language, detected_language_code, sentiment_tags, emotion_breakdown,
       key_signals, highlighted_signals, multilang_names, insight, insight_localized, recommendation)
     VALUES
      (:id, :user_id, :type, :input_text, :ui_lang, :primary_sentiment, :primary_sentiment_localized,
       :primary_emoji, :primary_description, :confidence, :is_sarcastic, :sarcasm_note,
       :detected_language, :detected_language_code, :sentiment_tags, :emotion_breakdown,
       :key_signals, :highlighted_signals, :multilang_names, :insight, :insight_localized, :recommendation)`,
    {
      ':id': a.id, ':user_id': a.user_id || null, ':type': a.type,
      ':input_text': a.input_text || null, ':ui_lang': a.ui_lang || 'en',
      ':primary_sentiment': a.primary_sentiment || 'NEUTRAL',
      ':primary_sentiment_localized': a.primary_sentiment_localized || a.primary_sentiment || 'NEUTRAL',
      ':primary_emoji': a.primary_emoji || '😐',
      ':primary_description': a.primary_description || '',
      ':confidence': a.confidence || 0,
      ':is_sarcastic': a.is_sarcastic || 0,
      ':sarcasm_note': a.sarcasm_note || null,
      ':detected_language': a.detected_language || 'English',
      ':detected_language_code': a.detected_language_code || 'en',
      ':sentiment_tags': a.sentiment_tags || '[]',
      ':emotion_breakdown': a.emotion_breakdown || '[]',
      ':key_signals': a.key_signals || '[]',
      ':highlighted_signals': a.highlighted_signals || '[]',
      ':multilang_names': a.multilang_names || '[]',
      ':insight': a.insight || null,
      ':insight_localized': a.insight_localized || null,
      ':recommendation': a.recommendation || '{}'
    }
  );
  save();
}

function getAllAnalyses({ limit = 50, offset = 0, type = null, userId = null } = {}) {
  if (!db) return [];
  let q = 'SELECT * FROM analyses WHERE 1=1';
  if (type)   q += ` AND type='${esc(type)}'`;
  if (userId) q += ` AND user_id='${esc(userId)}'`;
  q += ` ORDER BY created_at DESC LIMIT ${parseInt(limit)} OFFSET ${parseInt(offset)}`;
  return toRows(db.exec(q));
}

const getAnalysisById    = id => db ? toRows(db.exec(`SELECT * FROM analyses WHERE id='${esc(id)}' LIMIT 1`))[0] || null : null;
const deleteAnalysisById = id => { if (db) { db.run(`DELETE FROM analyses WHERE id='${esc(id)}'`); save(); } };
const deleteAllAnalyses  = (userId = null) => {
  if (!db) return;
  db.run(userId ? `DELETE FROM analyses WHERE user_id='${esc(userId)}'` : 'DELETE FROM analyses');
  save();
};

// ── Stats & Analytics ─────────────────────────────────────────
const getStats = (userId = null) => {
  if (!db) return { total: 0, byType: [], topSentiments: [], sarcasmDetected: 0, avgConfidence: 0 };
  const w = userId ? `WHERE user_id='${esc(userId)}'` : '';
  return {
    total:           db.exec(`SELECT COUNT(*) c FROM analyses ${w}`)[0]?.values[0][0] || 0,
    byType:          toRows(db.exec(`SELECT type, COUNT(*) count FROM analyses ${w} GROUP BY type`)),
    topSentiments:   toRows(db.exec(`SELECT primary_sentiment, COUNT(*) count FROM analyses ${w} GROUP BY primary_sentiment ORDER BY count DESC LIMIT 8`)),
    sarcasmDetected: db.exec(`SELECT COUNT(*) c FROM analyses ${w ? w + ' AND' : 'WHERE'} is_sarcastic=1`)[0]?.values[0][0] || 0,
    avgConfidence:   Math.round(db.exec(`SELECT AVG(confidence) a FROM analyses ${w}`)[0]?.values[0][0] || 0),
  };
};

function getDashboardData(userId) {
  if (!db) return {};
  const w = userId ? `WHERE user_id='${esc(userId)}'` : 'WHERE 1=1';
  const w2 = userId ? `AND user_id='${esc(userId)}'` : '';

  // Weekly trend (last 7 days)
  const weekly = toRows(db.exec(
    `SELECT date(created_at) as day, primary_sentiment, COUNT(*) as count
     FROM analyses ${w} AND created_at >= datetime('now','-7 days')
     GROUP BY day, primary_sentiment ORDER BY day ASC`
  ));

  // Monthly trend (last 30 days)
  const monthly = toRows(db.exec(
    `SELECT date(created_at) as day, primary_sentiment, COUNT(*) as count
     FROM analyses ${w} AND created_at >= datetime('now','-30 days')
     GROUP BY day, primary_sentiment ORDER BY day ASC`
  ));

  // Emotion distribution
  const distribution = toRows(db.exec(
    `SELECT primary_sentiment, primary_emoji, COUNT(*) as count
     FROM analyses ${w}
     GROUP BY primary_sentiment ORDER BY count DESC LIMIT 12`
  ));

  // Sarcasm rate
  const total      = db.exec(`SELECT COUNT(*) FROM analyses ${w}`)[0]?.values[0][0] || 0;
  const sarcastic  = db.exec(`SELECT COUNT(*) FROM analyses WHERE is_sarcastic=1 ${w2}`)[0]?.values[0][0] || 0;
  const sarcasmRate = total > 0 ? Math.round((sarcastic / total) * 100) : 0;

  // Avg confidence trend
  const confTrend = toRows(db.exec(
    `SELECT date(created_at) as day, ROUND(AVG(confidence),1) as avg_conf
     FROM analyses ${w} AND created_at >= datetime('now','-30 days')
     GROUP BY day ORDER BY day ASC`
  ));

  // Type distribution
  const byType = toRows(db.exec(
    `SELECT type, COUNT(*) as count FROM analyses ${w} GROUP BY type`
  ));

  // Most active hours
  const hourly = toRows(db.exec(
    `SELECT strftime('%H',created_at) as hour, COUNT(*) as count
     FROM analyses ${w} GROUP BY hour ORDER BY hour`
  ));

  return { weekly, monthly, distribution, sarcasmRate, total, sarcastic, confTrend, byType, hourly };
}

// ── API Keys ──────────────────────────────────────────────────
function createApiKey(k) {
  if (!db) return;
  db.run(
    `INSERT INTO api_keys (id, user_id, key_hash, key_preview, label) VALUES (:id,:uid,:kh,:kp,:lbl)`,
    { ':id': k.id, ':uid': k.user_id, ':kh': k.key_hash, ':kp': k.key_preview, ':lbl': k.label || 'My App' }
  );
  save();
}

function getApiKeyByHash(hash) {
  if (!db) return null;
  return toRows(db.exec(`SELECT * FROM api_keys WHERE key_hash='${esc(hash)}' AND is_active=1 LIMIT 1`))[0] || null;
}

function getApiKeysByUser(userId) {
  if (!db) return [];
  return toRows(db.exec(`SELECT id,key_preview,label,is_active,calls_total,calls_today,last_used,created_at FROM api_keys WHERE user_id='${esc(userId)}'`));
}

function incrementApiKeyUsage(id) {
  if (!db) return;
  // Reset daily count if date changed
  db.run(`UPDATE api_keys SET
    calls_today = CASE WHEN last_reset = date('now') THEN calls_today+1 ELSE 1 END,
    calls_total = calls_total+1,
    last_used   = datetime('now'),
    last_reset  = date('now')
    WHERE id='${esc(id)}'`);
  save();
}

function revokeApiKey(id, userId) {
  if (!db) return;
  db.run(`UPDATE api_keys SET is_active=0 WHERE id='${esc(id)}' AND user_id='${esc(userId)}'`);
  save();
}

// ── Batch Jobs ────────────────────────────────────────────────
function createBatchJob(j) {
  if (!db) return;
  db.run(`INSERT INTO batch_jobs (id,user_id,status,total) VALUES (:id,:uid,'pending',:t)`,
    { ':id': j.id, ':uid': j.user_id || null, ':t': j.total });
  save();
}

function updateBatchJob(id, fields) {
  if (!db) return;
  const sets = Object.entries(fields).map(([k, v]) => `${k}='${esc(typeof v === 'object' ? JSON.stringify(v) : v)}'`).join(',');
  db.run(`UPDATE batch_jobs SET ${sets}, updated_at=datetime('now') WHERE id='${esc(id)}'`);
  save();
}

function getBatchJob(id) {
  if (!db) return null;
  return toRows(db.exec(`SELECT * FROM batch_jobs WHERE id='${esc(id)}' LIMIT 1`))[0] || null;
}

// ── Chat Sessions ─────────────────────────────────────────────
function upsertChatSession(id, userId, messages) {
  if (!db) return;
  const exists = toRows(db.exec(`SELECT id FROM chat_sessions WHERE id='${esc(id)}' LIMIT 1`)).length;
  if (exists) {
    db.run(`UPDATE chat_sessions SET messages='${esc(JSON.stringify(messages))}',updated_at=datetime('now') WHERE id='${esc(id)}'`);
  } else {
    db.run(`INSERT INTO chat_sessions (id,user_id,messages) VALUES ('${esc(id)}','${esc(userId || '')}','${esc(JSON.stringify(messages))}')`);
  }
  save();
}

function getChatSession(id) {
  if (!db) return null;
  return toRows(db.exec(`SELECT * FROM chat_sessions WHERE id='${esc(id)}' LIMIT 1`))[0] || null;
}

// ── Alerts ────────────────────────────────────────────────────
function createAlert(a) {
  if (!db) return;
  db.run(`INSERT INTO alerts (id,user_id,type,message) VALUES ('${esc(a.id)}','${esc(a.user_id)}','${esc(a.type)}','${esc(a.message)}')`);
  save();
}

function getAlerts(userId) {
  if (!db) return [];
  return toRows(db.exec(`SELECT * FROM alerts WHERE user_id='${esc(userId)}' ORDER BY created_at DESC LIMIT 20`));
}

function markAlertRead(id, userId) {
  if (!db) return;
  db.run(`UPDATE alerts SET is_read=1 WHERE id='${esc(id)}' AND user_id='${esc(userId)}'`);
  save();
}

function getRecentSentiments(userId, hours = 48) {
  if (!db) return [];
  return toRows(db.exec(
    `SELECT primary_sentiment, created_at FROM analyses
     WHERE user_id='${esc(userId)}' AND created_at >= datetime('now','-${parseInt(hours)} hours')
     ORDER BY created_at DESC LIMIT 30`
  ));
}

module.exports = {
  initDB, save,
  // Users
  createUser, getUserByEmail, getUserById, updateUser,
  // Analyses
  insertAnalysis, getAllAnalyses, getAnalysisById, deleteAnalysisById, deleteAllAnalyses,
  // Stats
  getStats, getDashboardData, getRecentSentiments,
  // API Keys
  createApiKey, getApiKeyByHash, getApiKeysByUser, incrementApiKeyUsage, revokeApiKey,
  // Batch
  createBatchJob, updateBatchJob, getBatchJob,
  // Chat
  upsertChatSession, getChatSession,
  // Alerts
  createAlert, getAlerts, markAlertRead,
};

// Additional helpers needed by auth routes
function getUserFullById(id) {
  if (!db) return null;
  return toRows(db.exec(`SELECT * FROM users WHERE id='${esc(id)}' LIMIT 1`))[0] || null;
}
function getUserByResetToken(token) {
  if (!db) return null;
  return toRows(db.exec(`SELECT * FROM users WHERE reset_token='${esc(token)}' LIMIT 1`))[0] || null;
}
module.exports.getUserFullById    = getUserFullById;
module.exports.getUserByResetToken= getUserByResetToken;
