const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/productionController');
const { protect, authorizeModule, authorizeDelete } = require('../middleware/auth');

router.use(protect, authorizeModule('production'));
router.get('/', ctrl.listProduction);
router.post('/', ctrl.createProduction);
router.put('/:id', ctrl.updateProduction);
router.delete('/:id', authorizeDelete, ctrl.deleteProduction);
module.exports = router;
