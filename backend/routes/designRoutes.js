const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/designController');
const { protect, authorizeModule, authorizeDelete } = require('../middleware/auth');
const { uploadDesign } = require('../middleware/upload');

router.use(protect, authorizeModule('designs'));
router.get('/', ctrl.listDesigns);
router.post('/', uploadDesign.single('designImage'), ctrl.createDesign);
router.put('/:id', uploadDesign.single('designImage'), ctrl.updateDesign);
router.delete('/:id', authorizeDelete, ctrl.deleteDesign);
module.exports = router;
