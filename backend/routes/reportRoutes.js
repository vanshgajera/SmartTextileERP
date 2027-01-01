const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/reportController');
const { protect, authorizeModule } = require('../middleware/auth');

router.use(protect, authorizeModule('reports'));
router.get('/overview', ctrl.getReportsOverview);
module.exports = router;
