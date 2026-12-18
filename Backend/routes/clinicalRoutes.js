const express = require('express');
const appointmentController = require('../controllers/appointmentController');
const medicalRecordController = require('../controllers/medicalRecordController');
const prescriptionController = require('../controllers/prescriptionController');
const { requireRole } = require('../middleware/auth');
const { validateIdParam } = require('../middleware/errorHandler');

const router = express.Router();
router.param('id', validateIdParam);

// Appointments
router.get('/appointments', requireRole('Administrator', 'Doctor', 'Receptionist'), appointmentController.index);
router.get('/appointments/new', requireRole('Administrator', 'Receptionist'), appointmentController.showNewForm);
router.post('/appointments', requireRole('Administrator', 'Receptionist'), appointmentController.create);
router.get('/appointments/:id', requireRole('Administrator', 'Doctor', 'Receptionist'), appointmentController.show);
router.post('/appointments/:id/reschedule', requireRole('Administrator', 'Receptionist'), appointmentController.reschedule);
router.post('/appointments/:id/status', requireRole('Administrator', 'Doctor', 'Receptionist'), appointmentController.updateStatus);

// Medical Records
router.get('/medical-records', requireRole('Administrator', 'Doctor'), medicalRecordController.index);
router.get('/medical-records/new', requireRole('Administrator', 'Doctor'), medicalRecordController.showNewForm);
router.post('/medical-records', requireRole('Administrator', 'Doctor'), medicalRecordController.create);
router.get('/medical-records/:id', requireRole('Administrator', 'Doctor'), medicalRecordController.show);
router.get('/medical-records/:id/edit', requireRole('Administrator', 'Doctor'), medicalRecordController.showEditForm);
router.post('/medical-records/:id/edit', requireRole('Administrator', 'Doctor'), medicalRecordController.update);

// Prescriptions
router.get('/prescriptions', requireRole('Administrator', 'Doctor', 'Pharmacist'), prescriptionController.index);
router.get('/prescriptions/new', requireRole('Administrator', 'Doctor'), prescriptionController.showNewForm);
router.post('/prescriptions', requireRole('Administrator', 'Doctor'), prescriptionController.create);
router.get('/prescriptions/:id', requireRole('Administrator', 'Doctor', 'Pharmacist'), prescriptionController.show);
router.post('/prescriptions/:id/items', requireRole('Administrator', 'Doctor'), prescriptionController.addItem);
router.post('/prescriptions/:id/dispense', requireRole('Administrator', 'Pharmacist'), prescriptionController.dispense);
router.post('/prescriptions/:id/cancel', requireRole('Administrator', 'Doctor'), prescriptionController.cancel);

module.exports = router;
