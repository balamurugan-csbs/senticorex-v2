// ============================================================
// routes/auth.js — SentiCore v6
// Login, Signup, OTP Verification, Forgot/Reset Password
// ============================================================
const router  = require('express').Router();
const bcrypt  = require('bcryptjs');
const crypto  = require('crypto');
const { v4: uuidv4 } = require('uuid');
const db      = require('../models/db');
const { signToken, requireAuth } = require('../middleware/auth');
const emailSvc = require('../services/emailService');

const REQUIRE_VERIFY = process.env.REQUIRE_EMAIL_VERIFY !== 'false';
const safe = u => ({ id: u.id, name: u.name, email: u.email, is_verified: !!u.is_verified, created_at: u.created_at });

// POST /api/auth/signup
router.post('/signup', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password)
      return res.status(400).json({ success: false, message: 'Name, email and password are required.' });
    if (password.length < 6)
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    if (db.getUserByEmail(email))
      return res.status(409).json({ success: false, message: 'Email already registered. Please log in.' });

    const hashed  = await bcrypt.hash(password, 10);
    const otp     = emailSvc.generateOTP();
    const expires = emailSvc.getOTPExpiry(10);

    const user = {
      id: uuidv4(), name: name.trim(),
      email: email.toLowerCase().trim(), password: hashed,
      is_verified: REQUIRE_VERIFY ? 0 : 1
    };
    db.createUser(user);

    if (REQUIRE_VERIFY) {
      db.updateUser(user.id, { otp_code: otp, otp_expires: expires });
      const result = await emailSvc.sendOTPEmail(email, name, otp);
      return res.json({
        success: true, requireVerification: true, userId: user.id,
        message: 'Account created! Check your email for the 6-digit OTP.',
        ...(result.dev ? { devOtp: otp } : {})
      });
    }
    res.json({ success: true, token: signToken(user), user: safe(user) });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// POST /api/auth/verify-otp
router.post('/verify-otp', async (req, res) => {
  try {
    const { userId, otp } = req.body;
    if (!userId || !otp) return res.status(400).json({ success: false, message: 'userId and otp required.' });
    const user = db.getUserFullById(userId);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    if (user.is_verified) return res.json({ success: true, token: signToken(user), user: safe(user) });
    if (!user.otp_code || user.otp_code !== otp.toString())
      return res.status(400).json({ success: false, message: 'Invalid OTP. Please check your email.' });
    if (new Date() > new Date(user.otp_expires))
      return res.status(400).json({ success: false, message: 'OTP expired. Click Resend.' });
    db.updateUser(userId, { is_verified: '1', otp_code: '', otp_expires: '' });
    const updated = { ...db.getUserById(userId), is_verified: 1 };
    res.json({ success: true, token: signToken(updated), user: safe(updated) });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// POST /api/auth/resend-otp
router.post('/resend-otp', async (req, res) => {
  try {
    const { userId } = req.body;
    const user = db.getUserFullById(userId);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    if (user.is_verified) return res.json({ success: true, message: 'Already verified.' });
    const otp = emailSvc.generateOTP();
    db.updateUser(userId, { otp_code: otp, otp_expires: emailSvc.getOTPExpiry(10) });
    const result = await emailSvc.sendOTPEmail(user.email, user.name, otp);
    res.json({ success: true, message: 'New OTP sent!', ...(result.dev ? { devOtp: otp } : {}) });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ success: false, message: 'Email and password required.' });
    const user = db.getUserByEmail(email.toLowerCase().trim());
    if (!user) return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    if (!await bcrypt.compare(password, user.password))
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    if (REQUIRE_VERIFY && !user.is_verified)
      return res.status(403).json({ success: false, requireVerification: true, userId: user.id, message: 'Please verify your email first.' });
    res.json({ success: true, token: signToken(user), user: safe(user) });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    const user = db.getUserByEmail((email || '').toLowerCase().trim());
    if (!user) return res.json({ success: true, message: 'If that email exists, a reset link has been sent.' });
    const token = crypto.randomBytes(32).toString('hex');
    const expires = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    db.updateUser(user.id, { reset_token: token, reset_expires: expires });
    const result = await emailSvc.sendPasswordResetEmail(user.email, user.name, token);
    res.json({ success: true, message: 'If that email exists, a reset link has been sent.', ...(result.dev ? { devLink: result.link } : {}) });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// POST /api/auth/reset-password
router.post('/reset-password', async (req, res) => {
  try {
    const { token, password } = req.body;
    if (!token || !password || password.length < 6)
      return res.status(400).json({ success: false, message: 'Valid token and password (min 6 chars) required.' });
    const user = db.getUserByResetToken(token);
    if (!user || new Date() > new Date(user.reset_expires))
      return res.status(400).json({ success: false, message: 'Invalid or expired reset link.' });
    db.updateUser(user.id, { password: await bcrypt.hash(password, 10), reset_token: '', reset_expires: '' });
    res.json({ success: true, message: 'Password updated! Please log in.' });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  const user = db.getUserById(req.user.id);
  if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
  res.json({ success: true, user: safe(user) });
});

module.exports = router;
