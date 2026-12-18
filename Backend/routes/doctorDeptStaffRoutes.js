const express = require('express');
const departmentController = require('../controllers/departmentController');
const doctorController = require('../controllers/doctorController');
const staffController = require('../controllers/staffController');
const { requireRole } = require('../middleware/auth');
const { validateIdParam } = require('../middleware/errorHandler');

const router = express.Router();
router.param('id', validateIdParam);

// Departments
router.get('/departments', requireRole('Administrator', 'Doctor', 'Receptionist'), departmentController.index);
router.get('/departments/new', requireRole('Administrator'), departmentController.showNewForm);
router.post('/departments', requireRole('Administrator'), departmentController.create);
router.get('/departments/:id', requireRole('Administrator', 'Doctor', 'Receptionist'), departmentController.show);
router.get('/departments/:id/edit', requireRole('Administrator'), departmentController.showEditForm);
router.post('/departments/:id/edit', requireRole('Administrator'), departmentController.update);

// Doctors
router.get('/doctors', requireRole('Administrator', 'Doctor', 'Receptionist'), doctorController.index);
router.get('/doctors/new', requireRole('Administrator'), doctorController.showNewForm);
router.post('/doctors', requireRole('Administrator'), doctorController.create);
router.get('/doctors/:id', requireRole('Administrator', 'Doctor', 'Receptionist'), doctorController.show);
router.get('/doctors/:id/edit', requireRole('Administrator'), doctorController.showEditForm);
router.post('/doctors/:id/edit', requireRole('Administrator'), doctorController.update);

// Staff (Administrator only)
router.get('/staff', requireRole('Administrator'), staffController.index);
router.get('/staff/new', requireRole('Administrator'), staffController.showNewForm);
router.post('/staff', requireRole('Administrator'), staffController.create);
router.get('/staff/:id/edit', requireRole('Administrator'), staffController.showEditForm);
router.post('/staff/:id/edit', requireRole('Administrator'), staffController.update);

module.exports = router;
