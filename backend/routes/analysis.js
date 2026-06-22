// routes/analysis.js
const router = require('express').Router();
const { optionalAuth } = require('../middleware/auth');
const ctrl = require('../controllers/analysisController');
router.post('/text',  optionalAuth, ctrl.analyzeText);
router.post('/image', optionalAuth, ctrl.analyzeImage);
router.post('/voice', optionalAuth, ctrl.analyzeVoice);
module.exports = router;
