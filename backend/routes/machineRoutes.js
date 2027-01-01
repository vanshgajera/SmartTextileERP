const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/machineController');
const { protect, authorizeModule, authorizeDelete } = require('../middleware/auth');

router.use(protect, authorizeModule('machines'));
router.get('/', ctrl.listMachines);
router.post('/', ctrl.createMachine);
router.put('/:id', ctrl.updateMachine);
router.post('/:id/maintenance', ctrl.addMaintenance);
router.delete('/:id', authorizeDelete, ctrl.deleteMachine);
module.exports = router;
