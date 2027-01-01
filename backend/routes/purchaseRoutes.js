const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/purchaseController');
const { protect, authorizeModule, authorizeDelete } = require('../middleware/auth');
const { uploadDocument } = require('../middleware/upload');

router.use(protect, authorizeModule('purchases'));
router.get('/', ctrl.listPurchases);
router.post('/', uploadDocument.single('invoiceAttachment'), ctrl.createPurchase);
router.delete('/:id', authorizeDelete, ctrl.deletePurchase);
module.exports = router;
