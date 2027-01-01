const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/customerController');
const { protect, authorizeModule, authorizeDelete } = require('../middleware/auth');

router.use(protect, authorizeModule('customers'));
router.get('/', ctrl.listCustomers);
router.get('/:id', ctrl.getCustomer);
router.post('/', ctrl.createCustomer);
router.put('/:id', ctrl.updateCustomer);
router.delete('/:id', authorizeDelete, ctrl.deleteCustomer);
module.exports = router;
