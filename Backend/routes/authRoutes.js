const express = require('express');
const authController = require('../controllers/authController');
const dashboardController = require('../controllers/dashboardController');
const userController = require('../controllers/userController');
const { requireAuth, requireRole } = require('../middleware/auth');
const { validateIdParam } = require('../middleware/errorHandler');

const router = express.Router();
router.param('id', validateIdParam);

router.get('/', (req, res) => {
  if (req.session && req.session.user) {
    return res.redirect('/dashboard');
  }
  return res.redirect('/login');
});

router.get('/login', authController.showLogin);
router.post('/login', authController.handleLogin);
router.post('/logout', authController.handleLogout);

router.get('/dashboard', requireAuth, dashboardController.showDashboard);

router.get('/users', requireRole('Administrator'), userController.index);
router.post('/users', requireRole('Administrator'), userController.create);
router.post('/users/:id/status', requireRole('Administrator'), userController.toggleStatus);

module.exports = router;
