const express = require('express');
const pharmacyController = require('../controllers/pharmacyController');
const billingController = require('../controllers/billingController');
const { requireRole } = require('../middleware/auth');
const { validateIdParam } = require('../middleware/errorHandler');

const router = express.Router();
router.param('id', validateIdParam);
router.param('itemId', validateIdParam);

// Pharmacy & Inventory
router.get('/pharmacy', requireRole('Administrator', 'Doctor', 'Pharmacist'), pharmacyController.index);
router.get('/pharmacy/new', requireRole('Administrator', 'Pharmacist'), pharmacyController.showNewForm);
router.post('/pharmacy', requireRole('Administrator', 'Pharmacist'), pharmacyController.create);
router.get('/pharmacy/:id', requireRole('Administrator', 'Doctor', 'Pharmacist'), pharmacyController.show);
router.get('/pharmacy/:id/edit', requireRole('Administrator', 'Pharmacist'), pharmacyController.showEditForm);
router.post('/pharmacy/:id/edit', requireRole('Administrator', 'Pharmacist'), pharmacyController.update);
router.post('/pharmacy/:id/stock', requireRole('Administrator', 'Pharmacist'), pharmacyController.recordStockMovement);

// Billing & Payments
router.get('/billing', requireRole('Administrator', 'Receptionist', 'Pharmacist'), billingController.index);
router.get('/billing/new', requireRole('Administrator', 'Receptionist'), billingController.showNewForm);
router.post('/billing', requireRole('Administrator', 'Receptionist'), billingController.create);
router.get('/billing/:id', requireRole('Administrator', 'Receptionist', 'Pharmacist'), billingController.show);
router.post('/billing/:id/items', requireRole('Administrator', 'Receptionist'), billingController.addItem);
router.post('/billing/:id/items/:itemId/delete', requireRole('Administrator', 'Receptionist'), billingController.removeItem);
router.post('/billing/:id/payments', requireRole('Administrator', 'Receptionist'), billingController.recordPayment);
router.post('/billing/:id/cancel', requireRole('Administrator', 'Receptionist'), billingController.cancelBill);

module.exports = router;
