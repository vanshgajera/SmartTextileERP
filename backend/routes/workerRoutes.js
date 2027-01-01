const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/workerController');
const { protect, authorizeModule, authorizeDelete } = require('../middleware/auth');

router.use(protect);

// Strictly for the logged-in worker to view ONLY their own working-day hazri (attendance)
router.get('/my-attendance', ctrl.getMyAttendance);

router.use(authorizeModule('workers'));
router.get('/', ctrl.listWorkers);
router.post('/', ctrl.createWorker);
router.post('/attendance', ctrl.markAttendance);
router.get('/:id/attendance', ctrl.getWorkerAttendance);
router.get('/:id/daily-production', ctrl.getWorkerDailyProduction);
router.post('/:id/daily-production', ctrl.addWorkerDailyProduction);
router.put('/:id', ctrl.updateWorker);
router.delete('/:id', authorizeDelete, ctrl.deleteWorker);
module.exports = router;
