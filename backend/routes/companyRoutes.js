const express = require('express');
const router = express.Router();
const companyController = require('../controllers/companyController');
const { protect, authorize } = require('../middleware/auth');
const { uploadLogo } = require('../middleware/upload');

// Authenticated users can view company info (for headers/invoices)
router.get('/', protect, companyController.getCompany);

// Only Admin can modify company profile and upload logo
router.put('/', protect, authorize('admin'), companyController.upsertCompany);
router.post('/logo', protect, authorize('admin'), uploadLogo.single('logo'), companyController.uploadCompanyLogo);

module.exports = router;
