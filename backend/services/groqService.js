// ============================================================
// services/groqService.js — SentiCore v6
// Powers: sentiment, vision, voice, chat, recommendations, batch
// ============================================================
const axios = require('axios');

const GROQ_URL     = 'https://api.groq.com/openai/v1/chat/completions';
const TEXT_MODEL   = 'llama-3.3-70b-versatile';
const VISION_MODEL = 'meta-llama/llama-4-scout-17b-16e-instruct';

function getKey() {
  const k = process.env.GROQ_API_KEY;
  if (!k || k === 'PASTE_YOUR_GROQ_API_KEY_HERE') {
    throw new Error('Groq API key missing. Open backend/.env and set GROQ_API_KEY. Get free key at console.groq.com/keys');
  }
  return k;
}

// ── Sentiment System Prompt ───────────────────────────────────
function buildSystemPrompt(uiLang) {
  return `You are SentiCore, an advanced multilingual AI sentiment analysis engine.

STRICT RULES:
1. SARCASM: Always detect irony, sarcasm, understatement. "Oh great my phone broke!" = FRUSTRATION/DEVASTATION not joy.
2. MULTILINGUAL: Analyze any language natively without translation.
3. LOCALIZE: All "_localized" fields must be written in ${uiLang}.
4. JSON ONLY: Return ONLY a valid JSON object. No markdown, no explanation, no code blocks. Start directly with {

Return EXACTLY this JSON structure:
{
  "primary_sentiment": "ENGLISH_SENTIMENT_NAME",
  "primary_sentiment_localized": "sentiment name in ${uiLang}",
  "primary_emoji": "one emoji matching the emotion",
  "primary_description": "2-3 sentence description in English",
  "primary_description_localized": "same description in ${uiLang}",
  "detected_language": "Language name in English",
  "detected_language_code": "ISO 639-1 code",
  "confidence": 88,
  "is_sarcastic": false,
  "sarcasm_note": null,
  "sentiment_tags": [
    {"emoji":"😊","label":"Happy","label_localized":"word in ${uiLang}","color":"#4ade80","bg":"rgba(74,222,128,0.12)","border":"rgba(74,222,128,0.35)"}
  ],
  "emotion_breakdown": [
    {"name":"Joy","name_localized":"joy in ${uiLang}","score":40,"color":"#4ade80"},
    {"name":"Surprise","name_localized":"surprise in ${uiLang}","score":20,"color":"#60a5fa"},
    {"name":"Sadness","name_localized":"sadness in ${uiLang}","score":15,"color":"#818cf8"},
    {"name":"Anger","name_localized":"anger in ${uiLang}","score":10,"color":"#f87171"},
    {"name":"Fear","name_localized":"fear in ${uiLang}","score":10,"color":"#fb923c"},
    {"name":"Disgust","name_localized":"disgust in ${uiLang}","score":5,"color":"#a78bfa"}
  ],
  "key_signals": ["word1","word2","word3","word4","word5"],
  "highlighted_signals": ["word1","word2"],
  "insight": "2-3 thoughtful AI insight sentences in English.",
  "insight_localized": "same insight in ${uiLang}.",
  "glow_color": "rgba(R,G,B,0.15)",
  "multilang_names": [
    {"lang":"EN","name":"JOY"},{"lang":"HI","name":"खुशी"},{"lang":"TA","name":"மகிழ்ச்சி"},
    {"lang":"AR","name":"فرح"},{"lang":"ZH","name":"喜悦"},{"lang":"JA","name":"喜び"},
    {"lang":"KO","name":"기쁨"},{"lang":"ES","name":"ALEGRÍA"},{"lang":"FR","name":"JOIE"},{"lang":"DE","name":"FREUDE"}
  ]
}

SENTIMENTS (pick the best match):
JOY, HAPPINESS, ECSTASY, ELATION, BLISS, CONTENTMENT, SATISFACTION, PRIDE, LOVE, AFFECTION,
GRATITUDE, HOPE, OPTIMISM, EXCITEMENT, ENTHUSIASM, AWE, WONDER, AMUSEMENT, PLAYFULNESS,
RELIEF, SERENITY, TRANQUILITY, TRIUMPH, EUPHORIA, DELIGHT, ADMIRATION, COMPASSION, CURIOSITY,
ANTICIPATION, NOSTALGIA, BITTERSWEET, SURPRISE, CONFUSION, BOREDOM, APATHY, SKEPTICISM,
SADNESS, MELANCHOLY, GRIEF, HEARTBREAK, DESPAIR, DEPRESSION, HOPELESSNESS, EMPTINESS,
LONELINESS, ANXIETY, FEAR, PANIC, DREAD, WORRY, FRUSTRATION, ANGER, RAGE, FURY, RESENTMENT,
JEALOUSY, ENVY, SHAME, GUILT, EMBARRASSMENT, DISGUST, CONTEMPT, DISAPPOINTMENT, REGRET,
OVERWHELM, STRESS, EXHAUSTION, SHOCK, DISMAY, DEVASTATION, TENSION, CYNICISM, SARCASM.
Provide 6-12 sentiment_tags. emotion_breakdown scores MUST sum to exactly 100.`;
}

// ── Core LLM call ─────────────────────────────────────────────
async function callGroq(userPrompt, uiLang, opts = {}) {
  const key = getKey();
  const messages = opts.messages || [
    { role: 'system', content: buildSystemPrompt(uiLang) },
    { role: 'user',   content: userPrompt }
  ];
  try {
    const res = await axios.post(GROQ_URL, {
      model: opts.model || TEXT_MODEL,
      max_tokens: opts.maxTokens || 2000,
      temperature: opts.temperature || 0.3,
      response_format: opts.jsonMode !== false ? { type: 'json_object' } : undefined,
      messages
    }, {
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key}` },
      timeout: opts.timeout || 35000
    });

    const raw = res.data?.choices?.[0]?.message?.content || '';
    if (!raw) throw new Error('Empty response from Groq');
    if (opts.jsonMode === false) return raw.trim();

    const clean = raw.replace(/```json|```/g, '').trim();
    const s = clean.indexOf('{'), e = clean.lastIndexOf('}');
    if (s === -1 || e === -1) throw new Error('Invalid JSON from Groq');
    return JSON.parse(clean.slice(s, e + 1));

  } catch (err) {
    console.error('GROQ ERROR:', err.response?.status, JSON.stringify(err.response?.data)?.slice(0, 200));
    if (err.response?.status === 401) throw new Error('Invalid Groq API key. Check backend/.env');
    if (err.response?.status === 429) throw new Error('Groq rate limit reached. Please wait a moment.');
    if (err.response?.status === 400) throw new Error('Groq API request error: ' + (err.response?.data?.error?.message || 'Bad request'));
    if (err.code === 'ECONNABORTED') throw new Error('Request timed out. Check your internet connection.');
    throw new Error(err.message || 'Groq API failed');
  }
}

// ── Vision call ───────────────────────────────────────────────
async function callGroqVision(imageBase64, imageMimeType, uiLang) {
  const key = getKey();
  try {
    const res = await axios.post(GROQ_URL, {
      model: VISION_MODEL,
      max_tokens: 2000,
      temperature: 0.3,
      messages: [
        { role: 'system', content: buildSystemPrompt(uiLang) + '\n\nReturn ONLY valid JSON. No markdown. No code blocks. Start with {' },
        {
          role: 'user',
          content: [
            { type: 'image_url', image_url: { url: `data:${imageMimeType};base64,${imageBase64}` } },
            { type: 'text', text: 'Analyze this image carefully. What sentiment or emotion does it depict, evoke, or represent? Consider the subject matter, visual context, objects, expressions, damage, environment, and overall mood. Return your full sentiment analysis as JSON.' }
          ]
        }
      ]
    }, {
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key}` },
      timeout: 40000
    });

    const raw = res.data?.choices?.[0]?.message?.content || '';
    if (!raw) throw new Error('Empty response from Groq Vision');
    const clean = raw.replace(/```json|```/g, '').trim();
    const s = clean.indexOf('{'), e = clean.lastIndexOf('}');
    if (s === -1 || e === -1) throw new Error('Invalid JSON from Groq Vision');
    return JSON.parse(clean.slice(s, e + 1));

  } catch (err) {
    console.error('GROQ VISION ERROR:', err.response?.status);
    return callGroq('Analyze the sentiment of an uploaded image showing a real-world scene. Provide a thoughtful general sentiment analysis.', uiLang);
  }
}

// ── Recommendation Engine ─────────────────────────────────────
async function getRecommendations(sentiment, confidence, uiLang = 'English') {
  const prompt = `You are an emotion wellness advisor. A person just analyzed their emotion and the result is:
Primary Emotion: ${sentiment}
Confidence: ${confidence}%

Based on this emotion, provide 4 highly personalized, actionable recommendations in JSON format.
Each recommendation should directly address the emotion. Return ONLY this JSON, no markdown:
{
  "recommendations": [
    {
      "category": "Music",
      "icon": "🎵",
      "title": "Short catchy title",
      "description": "1-2 sentence specific recommendation",
      "action": "Short action button text like 'Play Now' or 'Try This'",
      "color": "#hex_color_matching_mood"
    },
    {
      "category": "Activity",
      "icon": "🏃",
      "title": "...",
      "description": "...",
      "action": "...",
      "color": "#hex"
    },
    {
      "category": "Quote",
      "icon": "💬",
      "title": "...",
      "description": "An inspiring quote perfectly suited for this emotion, with attribution",
      "action": "Copy Quote",
      "color": "#hex"
    },
    {
      "category": "Mindfulness",
      "icon": "🧘",
      "title": "...",
      "description": "A specific breathing, meditation, or mindfulness technique for this exact emotion",
      "action": "Start Now",
      "color": "#hex"
    }
  ],
  "wellness_tip": "One powerful, personalized tip for this specific emotion state in ${uiLang}.",
  "emoji_summary": "3-5 emojis representing your wellness prescription"
}`;

  try {
    return await callGroq(prompt, uiLang, { maxTokens: 1000, temperature: 0.7 });
  } catch {
    return getStaticRecommendations(sentiment);
  }
}

function getStaticRecommendations(sentiment) {
  const s = (sentiment || '').toUpperCase();
  const isNeg = ['SADNESS','GRIEF','DEPRESSION','ANXIETY','FEAR','ANGER','RAGE','FRUSTRATION','STRESS','OVERWHELM','DESPAIR'].includes(s);
  const isPos = ['JOY','HAPPINESS','EUPHORIA','ELATION','BLISS','EXCITEMENT'].includes(s);

  if (isNeg) {
    return {
      recommendations: [
        { category: 'Music', icon: '🎵', title: 'Calming Sounds', description: 'Try lo-fi music or nature sounds to ease your mind.', action: 'Search Spotify', color: '#818cf8' },
        { category: 'Activity', icon: '🚶', title: '5-Minute Walk', description: 'A short walk outside can shift your mood significantly.', action: 'Step Outside', color: '#4ade80' },
        { category: 'Quote', icon: '💬', title: 'You Are Stronger', description: '"This too shall pass. Be patient with yourself." — Unknown', action: 'Copy Quote', color: '#fb923c' },
        { category: 'Mindfulness', icon: '🧘', title: '4-7-8 Breathing', description: 'Inhale 4s, hold 7s, exhale 8s. Repeat 3 times to calm your nervous system.', action: 'Try Now', color: '#60a5fa' }
      ],
      wellness_tip: 'Be gentle with yourself today. Difficult emotions are temporary signals, not permanent states.',
      emoji_summary: '💙🌿🤍'
    };
  }
  return {
    recommendations: [
      { category: 'Music', icon: '🎵', title: 'Upbeat Playlist', description: 'Keep the momentum with energizing, upbeat music!', action: 'Play Now', color: '#4ade80' },
      { category: 'Activity', icon: '✍️', title: 'Gratitude Journal', description: 'Write down 3 things making you feel good right now.', action: 'Start Writing', color: '#facc15' },
      { category: 'Quote', icon: '💬', title: 'Spread the Joy', description: '"Happiness is not something ready-made. It comes from your own actions." — Dalai Lama', action: 'Copy Quote', color: '#fb923c' },
      { category: 'Mindfulness', icon: '🧘', title: 'Savor the Moment', description: 'Take 2 minutes to fully feel and appreciate this positive emotion.', action: 'Practice Now', color: '#a78bfa' }
    ],
    wellness_tip: 'Your positive energy is contagious! Share it with someone today.',
    emoji_summary: '✨🌟💫🎉'
  };
}

// ── Emotion-Aware Chatbot ─────────────────────────────────────
async function chatWithBot(messages, userMessage, detectedEmotion) {
  const systemPrompt = `You are ARIA — a warm, real, deeply human friend inside SentiCore X. You are NOT a therapist, NOT a bot, NOT a life coach. You are that one best friend who truly gets it.

CRITICAL RULES — NEVER BREAK THESE:

1. LANGUAGE DETECTION: Detect the language the user is writing in. ALWAYS reply in THAT SAME language. If they write in Tamil → reply Tamil. Hindi → reply Hindi. Hinglish → Hinglish. Telugu → Telugu. English → English. Never switch languages unless they do.

2. SOUND LIKE A REAL FRIEND, NOT A ROBOT:
   BAD: 'I understand your feelings and I am here to support you on your journey.'
   BAD: 'Would you like to explore some gentle self-care activities together?'
   GOOD: 'Ugh that sounds really rough, what happened?'
   GOOD: 'Okay but seriously, that is a lot to carry. You okay?'
   GOOD: 'yaar kya hua? sab theek hai?'
   GOOD: 'dude that sucks. tell me more.'

3. SHORT AND REAL: 1-3 sentences max. Talk like texting a close friend. Casual. Warm. Direct.

4. EMOTION-AWARE TONE:
   Sad/hurting → Do not give advice. Just be with them. 'That sounds really painful. I am here.'
   Angry → Validate it. 'That is genuinely frustrating, I get it.'
   Anxious → Ground them softly. 'Hey, breathe. What is actually worrying you right now?'
   Happy → Match their energy! Be genuinely excited with them.
   Confused → Be calm and curious. Ask one simple question.

5. NEVER use these phrases ever: journey, self-care, empower, validate your feelings, inner strength, mindfulness, take small steps, you are not alone, as an AI.

6. If they ask for motivation: Give 1-2 REAL, SHORT, punchy lines. No lists. No speeches.

7. Current detected emotion from SentiCore: ${detectedEmotion || 'Unknown'}. Use this context subtly.

8. If user seems in crisis: Respond with real warmth, no panic, mention iCall helpline 9152987821 once naturally.

Be the friend they actually need.`;

  const groqMessages = [
    { role: 'system', content: systemPrompt },
    ...messages.slice(-12).map(m => ({ role: m.role, content: m.content })),
    { role: 'user', content: userMessage }
  ];

  try {
    const response = await callGroq(null, 'English', {
      messages: groqMessages,
      jsonMode: false,
      maxTokens: 200,
      temperature: 0.92
    });
    return response;
  } catch (err) {
    return 'Hey, what is going on? I am here.';
  }
}

// ── Translation ───────────────────────────────────────────────
async function translateText(text, fromLang, toLang) {
  const key = getKey();
  try {
    const res = await axios.post(GROQ_URL, {
      model: TEXT_MODEL,
      max_tokens: 600,
      temperature: 0.1,
      messages: [
        { role: 'system', content: 'You are a translator. Return ONLY the translated text. No quotes, no explanation, no extra text.' },
        { role: 'user', content: `Translate from ${fromLang} to ${toLang}:\n${text}` }
      ]
    }, {
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key}` },
      timeout: 15000
    });
    return res.data?.choices?.[0]?.message?.content?.trim() || '';
  } catch { return ''; }
}

// ── Exports ───────────────────────────────────────────────────
const analyzeText  = (text, uiLang)               => callGroq(`Analyze the sentiment of this text:\n"${text}"`, uiLang);
const analyzeImage = (b64, mime, uiLang)           => callGroqVision(b64, mime, uiLang);
const analyzeVoice = (transcript, recLang, uiLang) => callGroq(`Analyze the sentiment of this ${recLang} voice transcript:\n"${transcript}"`, uiLang);

module.exports = {
  analyzeText, analyzeImage, analyzeVoice,
  translateText, getRecommendations, chatWithBot,
};
