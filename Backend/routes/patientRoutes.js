const express = require('express');
const patientController = require('../controllers/patientController');
const { requireRole } = require('../middleware/auth');
const { validateIdParam } = require('../middleware/errorHandler');

const router = express.Router();
router.param('id', validateIdParam);

router.get('/', requireRole('Administrator', 'Doctor', 'Receptionist', 'Pharmacist'), patientController.index);
router.get('/new', requireRole('Administrator', 'Receptionist'), patientController.showNewForm);
router.post('/', requireRole('Administrator', 'Receptionist'), patientController.create);
router.get('/:id', requireRole('Administrator', 'Doctor', 'Receptionist', 'Pharmacist'), patientController.show);
router.get('/:id/edit', requireRole('Administrator', 'Receptionist'), patientController.showEditForm);
router.post('/:id/edit', requireRole('Administrator', 'Receptionist'), patientController.update);
router.post('/:id/delete', requireRole('Administrator'), patientController.destroy);

module.exports = router;
