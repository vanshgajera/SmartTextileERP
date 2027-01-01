const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/supplierController');
const { protect, authorizeModule, authorizeDelete } = require('../middleware/auth');

router.use(protect, authorizeModule('suppliers'));
router.get('/', ctrl.listSuppliers);
router.get('/:id', ctrl.getSupplier);
router.post('/', ctrl.createSupplier);
router.put('/:id', ctrl.updateSupplier);
router.delete('/:id', authorizeDelete, ctrl.deleteSupplier);
module.exports = router;
