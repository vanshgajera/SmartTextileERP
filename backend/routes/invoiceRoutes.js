const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/invoiceController');
const { protect, authorizeModule } = require('../middleware/auth');

router.use(protect, authorizeModule('invoices'));
router.get('/', ctrl.listInvoices);
router.get('/:id', ctrl.getInvoice);
router.post('/', ctrl.createInvoice);
router.post('/:id/cancel', ctrl.cancelInvoice);
router.post('/:id/send-whatsapp', ctrl.sendInvoiceWhatsApp);
module.exports = router;
