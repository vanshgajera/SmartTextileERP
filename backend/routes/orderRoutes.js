const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/orderController');
const { protect, authorizeModule, authorizeDelete } = require('../middleware/auth');

router.use(protect, authorizeModule('orders'));
router.get('/', ctrl.listOrders);
router.post('/', ctrl.createOrder);
router.put('/:id', ctrl.updateOrder);
router.delete('/:id', authorizeDelete, ctrl.deleteOrder);
module.exports = router;
