# 🧠 SentiCore X v2.0 — Emotional Intelligence OS
### Hackathon Edition — Built to Win

---

## ⚡ SETUP IN 5 MINUTES

### Step 1 — Get FREE Groq API Key
→ https://console.groq.com/keys  (free, no credit card)

### Step 2 — Open in VS Code
- Unzip the folder
- VS Code → File → Open Folder → select `senticorex_v2`

### Step 3 — Add API Key
Open `backend/.env` and replace:
```
GROQ_API_KEY=PASTE_YOUR_GROQ_API_KEY_HERE
```
with your actual key:
```
GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxx
```

### Step 4 — Install & Run
Open VS Code terminal (Ctrl + ` ) and run:
```bash
cd backend
npm install
npm start
```

### Step 5 — Open Browser
Visit: **http://localhost:3000** 🎉

---

## 🚀 FEATURES (Hackathon Edition)

| Feature | Description |
|---------|-------------|
| 📝 Text Analysis | 70+ emotions, sarcasm detection, 25+ languages |
| 📷 Live Webcam | Real-time facial emotion detection every 10s |
| 🎙 Voice Analysis | Browser speech-to-text + emotion analysis |
| 🖼 Image Upload | Visual emotion recognition (Llama 4 Vision) |
| 🤖 ARIA Companion | Empathetic AI chatbot, emotion-aware memory |
| 📊 Dashboard | KPIs, charts, heatmap, session history |
| 🌿 Wellness Engine | AI-personalized recommendations per emotion |
| 🧘 Breathing Guide | Animated 4-7-8 breathing exercise |
| 🕐 Timeline | Full emotional journey with stats |
| 🚨 Crisis Detection | Auto-detects distress, shows helpline |
| 🌐 Multi-language | 25+ languages auto-detected |
| 🎭 Sarcasm Detection | AI identifies irony and sarcasm |

---

## 🛠 Requirements
- Node.js v18+ → https://nodejs.org (download LTS)
- Any modern browser (Chrome recommended)

Check Node version: `node --version`

---

## ❓ Troubleshooting

**"Cannot reach backend" error in browser:**
→ Make sure `npm start` is running in the `backend/` folder

**"Groq API key missing":**
→ Open `backend/.env` and add your key from https://console.groq.com/keys

**Port 3000 in use:**
→ Change `PORT=3000` to `PORT=3001` in `.env`, visit http://localhost:3001

**Webcam not working:**
→ Allow camera permission in browser. Requires HTTPS or localhost.
