// ============================================================
// server.js — SentiCore v6
// Production-Ready Emotion Intelligence Platform
// ============================================================
require('dotenv').config();

const express    = require('express');
const cors       = require('cors');
const helmet     = require('helmet');
const morgan     = require('morgan');
const path       = require('path');
const rateLimit  = require('express-rate-limit');
const { initDB } = require('./models/db');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── Security & Middleware ────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));
app.use(morgan('dev'));

// ── Global Rate Limiter (100 req/15min per IP) ───────────────
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please wait a few minutes.' }
});
app.use('/api', globalLimiter);

// ── Stricter limiter for analysis (30/min) ───────────────────
const analysisLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: { success: false, message: 'Analysis rate limit reached. Please wait 1 minute.' }
});
app.use('/api/analyze', analysisLimiter);
app.use('/api/batch',   analysisLimiter);
app.use('/api/chat',    analysisLimiter);

// ── Static Frontend ──────────────────────────────────────────
app.use(express.static(path.join(__dirname, '../frontend/public')));

// ── API Routes ───────────────────────────────────────────────
app.use('/api/auth',      require('./routes/auth'));
app.use('/api/analyze',   require('./routes/analysis'));
app.use('/api/history',   require('./routes/history'));
app.use('/api/translate', require('./routes/translate'));
app.use('/api/stats',     require('./routes/stats'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/export',    require('./routes/export'));
app.use('/api/batch',     require('./routes/batch'));
app.use('/api/chat',      require('./routes/chat'));
app.use('/api/apikeys',   require('./routes/apikeys'));
app.use('/api/alerts',    require('./routes/alerts'));
app.use('/api/v1',        require('./routes/publicApi'));  // Public API

// ── Health Check ─────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  const ok = !!(process.env.GROQ_API_KEY && process.env.GROQ_API_KEY !== 'PASTE_YOUR_GROQ_API_KEY_HERE');
  res.json({
    success: true,
    message: 'SentiCore v6 API running!',
    version: '6.0.0',
    ai_ready: ok,
    provider: 'Groq (Llama 3.3 70B)',
    features: ['sentiment', 'image-vision', 'voice', 'recommendations', 'chatbot', 'batch', 'dashboard', 'export', 'alerts', 'public-api', 'otp-auth']
  });
});

// ── SPA Fallback ─────────────────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/public/index.html'));
});

// ── Global Error Handler ─────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('❌ ERROR:', err.message);
  res.status(err.status || 500).json({ success: false, message: err.message });
});

// ── Start ────────────────────────────────────────────────────
initDB().then(() => {
  app.listen(PORT, () => {
    const ok = !!(process.env.GROQ_API_KEY && process.env.GROQ_API_KEY !== 'PASTE_YOUR_GROQ_API_KEY_HERE');
    console.log('\n╔══════════════════════════════════════════════════════╗');
    console.log('║          🧠  SentiCore v6.0 Started                 ║');
    console.log('╠══════════════════════════════════════════════════════╣');
    console.log(`║  🌐  http://localhost:${PORT}                          ║`);
    console.log(`║  🤖  Groq: ${ok ? '✅ Llama 3.3-70B Ready        ' : '❌ Add key to .env!            '}   ║`);
    console.log('║  💾  SQLite: ✅ Ready                                ║');
    console.log('║  🔐  Auth + OTP: ✅ Ready                            ║');
    console.log('║  🤖  EmoBot Chatbot: ✅ Ready                        ║');
    console.log('║  📊  Dashboard + Export: ✅ Ready                    ║');
    console.log('║  🔔  Alert Engine: ✅ Ready                          ║');
    console.log('║  🔑  Public API: ✅ Ready (/api/v1)                  ║');
    console.log('╚══════════════════════════════════════════════════════╝\n');
    if (!ok) console.warn('⚠️  Add your GROQ_API_KEY to backend/.env!\n   Get a free key at: https://console.groq.com/keys\n');
  });
}).catch(err => { console.error('Fatal DB error:', err.message); process.exit(1); });
