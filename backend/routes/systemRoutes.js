const express = require('express');
const router = express.Router();
const systemController = require('../controllers/systemController');
const { protect, authorize } = require('../middleware/auth');

router.get('/health', systemController.healthCheck);
router.get('/meta', protect, systemController.getMeta);
router.get('/audit-logs', protect, authorize('admin'), systemController.getAuditLogs);

module.exports = router;
