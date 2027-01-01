const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/consumptionController');
const { protect, authorizeModule, authorizeDelete } = require('../middleware/auth');

router.use(protect, authorizeModule('consumption'));
router.get('/', ctrl.listConsumptions);
router.post('/', ctrl.createConsumption);
router.put('/:id', ctrl.updateConsumption);
router.delete('/:id', authorizeDelete, ctrl.deleteConsumption);
module.exports = router;
