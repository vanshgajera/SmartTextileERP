const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/paymentController');
const { protect, authorizeModule, authorizeDelete } = require('../middleware/auth');

router.use(protect, authorizeModule('payments'));
router.get('/', ctrl.listPayments);
router.post('/', ctrl.createPayment);
router.delete('/:id', authorizeDelete, ctrl.deletePayment);
module.exports = router;
