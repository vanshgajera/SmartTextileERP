const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/materialController');
const { protect, authorizeDelete } = require('../middleware/auth');

router.use(protect);
router.get('/', ctrl.listMaterials);
router.get('/:id/history', ctrl.getMaterialHistory);
router.post('/', ctrl.createMaterial);
router.put('/:id', ctrl.updateMaterial);
router.delete('/:id', authorizeDelete, ctrl.deleteMaterial);
module.exports = router;
