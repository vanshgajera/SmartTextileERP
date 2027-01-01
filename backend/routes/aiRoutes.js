const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/aiController');
const chatCtrl = require('../controllers/chatController');
const { protect, authorizeModule } = require('../middleware/auth');

// Live multilingual AI Chatbot accessible to all authenticated roles
router.post('/chat', protect, chatCtrl.chatQuery);

router.use(protect, authorizeModule('ai_predictions'));
router.get('/readiness', ctrl.getReadiness);
router.post('/run', ctrl.runPredictions);
router.get('/history', ctrl.getHistory);
module.exports = router;
