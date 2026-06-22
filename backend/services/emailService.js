// ============================================================
// services/emailService.js — SentiCore v6
// Handles OTP verification and password reset emails
// ============================================================
const nodemailer = require('nodemailer');

function getTransporter() {
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;

  if (!user || !pass || user === 'your_gmail@gmail.com') {
    return null; // email not configured
  }

  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass }
  });
}

function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function getOTPExpiry(minutes = 10) {
  return new Date(Date.now() + minutes * 60 * 1000).toISOString();
}

async function sendOTPEmail(toEmail, name, otp) {
  const transporter = getTransporter();
  if (!transporter) {
    console.log(`📧 [DEV MODE] OTP for ${toEmail}: ${otp} (email not configured)`);
    return { success: true, dev: true, otp };
  }

  const html = `
  <!DOCTYPE html>
  <html>
  <body style="margin:0;padding:0;background:#060e1a;font-family:'Segoe UI',sans-serif;">
    <div style="max-width:480px;margin:40px auto;background:#0d1929;border:1px solid rgba(0,210,180,0.2);border-radius:16px;overflow:hidden;">
      <div style="background:linear-gradient(135deg,#00d2b4,#0ea5e9);padding:32px;text-align:center;">
        <h1 style="margin:0;color:#000;font-size:28px;font-weight:800;">🧠 SentiCore</h1>
        <p style="margin:8px 0 0;color:rgba(0,0,0,0.7);font-size:14px;">Emotion Intelligence Platform</p>
      </div>
      <div style="padding:32px;">
        <h2 style="color:#fff;margin:0 0 8px;">Hello, ${name}! 👋</h2>
        <p style="color:#8899aa;margin:0 0 24px;">Your email verification code:</p>
        <div style="background:rgba(0,210,180,0.1);border:2px solid rgba(0,210,180,0.3);border-radius:12px;padding:24px;text-align:center;margin:0 0 24px;">
          <div style="font-size:42px;font-weight:900;letter-spacing:12px;color:#00d2b4;font-family:monospace;">${otp}</div>
        </div>
        <p style="color:#8899aa;font-size:13px;margin:0 0 8px;">⏱ This code expires in <strong style="color:#fff;">10 minutes</strong></p>
        <p style="color:#8899aa;font-size:13px;margin:0;">🔒 If you didn't request this, you can safely ignore this email.</p>
      </div>
      <div style="padding:16px 32px;border-top:1px solid rgba(255,255,255,0.08);text-align:center;">
        <p style="color:#556;font-size:12px;margin:0;">SentiCore v6 — Powered by Groq AI</p>
      </div>
    </div>
  </body>
  </html>`;

  await transporter.sendMail({
    from: process.env.EMAIL_FROM || `SentiCore <${process.env.EMAIL_USER}>`,
    to: toEmail,
    subject: `${otp} — Your SentiCore Verification Code`,
    html
  });
  return { success: true };
}

async function sendPasswordResetEmail(toEmail, name, resetToken) {
  const transporter = getTransporter();
  const link = `http://localhost:${process.env.PORT || 3000}/?reset=${resetToken}`;

  if (!transporter) {
    console.log(`📧 [DEV MODE] Password reset link for ${toEmail}: ${link}`);
    return { success: true, dev: true, link };
  }

  const html = `
  <!DOCTYPE html>
  <html>
  <body style="margin:0;padding:0;background:#060e1a;font-family:'Segoe UI',sans-serif;">
    <div style="max-width:480px;margin:40px auto;background:#0d1929;border:1px solid rgba(255,77,122,0.2);border-radius:16px;overflow:hidden;">
      <div style="background:linear-gradient(135deg,#ff4d7a,#fb923c);padding:32px;text-align:center;">
        <h1 style="margin:0;color:#fff;font-size:28px;font-weight:800;">🔐 Password Reset</h1>
      </div>
      <div style="padding:32px;">
        <h2 style="color:#fff;margin:0 0 8px;">Hello, ${name}!</h2>
        <p style="color:#8899aa;margin:0 0 24px;">Click the button below to reset your password. This link expires in <strong style="color:#fff;">30 minutes</strong>.</p>
        <a href="${link}" style="display:block;background:linear-gradient(135deg,#ff4d7a,#fb923c);color:#fff;text-decoration:none;padding:16px;border-radius:10px;text-align:center;font-weight:700;font-size:16px;">Reset My Password</a>
        <p style="color:#556;font-size:12px;margin:24px 0 0;">If you didn't request this, ignore this email. Your password remains unchanged.</p>
      </div>
    </div>
  </body>
  </html>`;

  await transporter.sendMail({
    from: process.env.EMAIL_FROM || `SentiCore <${process.env.EMAIL_USER}>`,
    to: toEmail,
    subject: 'Reset Your SentiCore Password',
    html
  });
  return { success: true };
}

module.exports = { generateOTP, getOTPExpiry, sendOTPEmail, sendPasswordResetEmail };
