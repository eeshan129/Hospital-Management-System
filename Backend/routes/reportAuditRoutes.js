const express = require('express');
const reportController = require('../controllers/reportController');
const auditController = require('../controllers/auditController');
const { requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/reports', requireRole('Administrator', 'Doctor', 'Receptionist', 'Pharmacist'), reportController.index);
router.get('/audit-logs', requireRole('Administrator'), auditController.index);

module.exports = router;
