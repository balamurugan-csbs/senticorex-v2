// ============================================================
// services/alertEngine.js — SentiCore v6
// Detects emotion patterns and generates smart alerts
// ============================================================
const { v4: uuidv4 } = require('uuid');
const db = require('../models/db');

const NEGATIVE_EMOTIONS = new Set([
  'SADNESS','GRIEF','HEARTBREAK','DESPAIR','DEPRESSION','HOPELESSNESS','EMPTINESS',
  'LONELINESS','ANXIETY','FEAR','PANIC','DREAD','WORRY','FRUSTRATION','ANGER','RAGE',
  'FURY','RESENTMENT','STRESS','OVERWHELM','EXHAUSTION','DEVASTATION'
]);

const ALERT_RULES = [
  {
    id: 'repeated_sadness',
    check: (sentiments) => {
      const sadGroup = ['SADNESS','MELANCHOLY','GRIEF','HEARTBREAK','DESPAIR','DEPRESSION','HOPELESSNESS','EMPTINESS','LONELINESS'];
      const sadCount = sentiments.filter(s => sadGroup.includes(s.primary_sentiment?.toUpperCase())).length;
      return sadCount >= 4;
    },
    type: 'wellness',
    message: "💙 You've been expressing sadness frequently lately. Remember — it's okay to ask for support. Would you like to talk to EmoBot or explore some calming recommendations?"
  },
  {
    id: 'high_anger',
    check: (sentiments) => {
      const angerGroup = ['ANGER','RAGE','FURY','RESENTMENT','FRUSTRATION'];
      const count = sentiments.filter(s => angerGroup.includes(s.primary_sentiment?.toUpperCase())).length;
      return count >= 3;
    },
    type: 'stress',
    message: "🔥 We've noticed elevated frustration or anger in your recent analyses. Try our breathing exercises — just 5 minutes can make a big difference."
  },
  {
    id: 'stress_streak',
    check: (sentiments) => {
      const stressGroup = ['STRESS','OVERWHELM','EXHAUSTION','ANXIETY','WORRY','DREAD'];
      const count = sentiments.filter(s => stressGroup.includes(s.primary_sentiment?.toUpperCase())).length;
      return count >= 4;
    },
    type: 'burnout',
    message: "⚠️ You seem to be under significant stress lately. Burnout is real — please take a break and prioritize self-care today."
  },
  {
    id: 'positive_streak',
    check: (sentiments) => {
      const posGroup = ['JOY','HAPPINESS','EUPHORIA','BLISS','ELATION','EXCITEMENT','GRATITUDE','HOPE','OPTIMISM'];
      const count = sentiments.filter(s => posGroup.includes(s.primary_sentiment?.toUpperCase())).length;
      return count >= 5;
    },
    type: 'celebration',
    message: "🌟 Amazing! You've been on a positivity streak! Your emotional health is thriving. Keep doing whatever you're doing — it's working!"
  },
  {
    id: 'anxiety_pattern',
    check: (sentiments) => {
      const anxGroup = ['ANXIETY','FEAR','PANIC','DREAD','WORRY'];
      const count = sentiments.filter(s => anxGroup.includes(s.primary_sentiment?.toUpperCase())).length;
      return count >= 3;
    },
    type: 'anxiety',
    message: "💛 It looks like anxiety has been present in your recent sessions. You're not alone in this. Try the 4-7-8 breathing technique or speak with EmoBot."
  }
];

async function checkAndCreateAlerts(userId) {
  if (!userId) return [];
  try {
    const recent = db.getRecentSentiments(userId, 72); // last 72 hours
    if (recent.length < 3) return [];

    const newAlerts = [];
    for (const rule of ALERT_RULES) {
      if (rule.check(recent)) {
        // Don't spam — check if this alert type was created in last 24h
        const existing = db.getAlerts(userId).find(a =>
          a.type === rule.type && !a.is_read &&
          new Date(a.created_at) > new Date(Date.now() - 24 * 60 * 60 * 1000)
        );
        if (!existing) {
          const alert = { id: uuidv4(), user_id: userId, type: rule.type, message: rule.message };
          db.createAlert(alert);
          newAlerts.push(alert);
        }
      }
    }
    return newAlerts;
  } catch (err) {
    console.error('Alert engine error:', err.message);
    return [];
  }
}

module.exports = { checkAndCreateAlerts };
