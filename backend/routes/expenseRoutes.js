const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/expenseController');
const { protect, authorizeModule, authorizeDelete } = require('../middleware/auth');

router.use(protect, authorizeModule('expenses'));
router.get('/', ctrl.listExpenses);
router.post('/', ctrl.createExpense);
router.put('/:id', ctrl.updateExpense);
router.delete('/:id', authorizeDelete, ctrl.deleteExpense);
module.exports = router;
