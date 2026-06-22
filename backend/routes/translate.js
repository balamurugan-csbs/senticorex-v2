// routes/translate.js
const router = require('express').Router();
const { translateText } = require('../services/groqService');
router.post('/', async (req, res) => {
  try {
    const { text, from, to } = req.body;
    if (!text || !to) return res.status(400).json({ success: false, message: 'text and to are required.' });
    const result = await translateText(text, from || 'English', to);
    res.json({ success: true, data: { translated: result } });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});
module.exports = router;
