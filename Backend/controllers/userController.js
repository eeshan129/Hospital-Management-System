const bcrypt = require('bcryptjs');
const userModel = require('../models/userModel');
const { setFlash, getUserContext } = require('../middleware/auth');
const { cleanString, isNonEmpty, isPositiveInt, isValidEmail, normalizePgError } = require('../utils/validators');

async function index(req, res, next) {
  try {
    const [users, roles] = await Promise.all([
      userModel.listAllUsers(),
      userModel.listRoles()
    ]);
    return res.render('users/index', {
      title: 'User Accounts - CityCare HMS',
      users,
      roles
    });
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  try {
    const username = cleanString(req.body.username);
    const email = cleanString(req.body.email);
    const fullName = cleanString(req.body.full_name);
    const roleId = Number(req.body.role_id);
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!isNonEmpty(username) || !isValidEmail(email) || !isNonEmpty(fullName) || !isPositiveInt(roleId) || password.length < 8) {
      setFlash(req, 'danger', 'All fields are required and password must be at least 8 characters.');
      return res.redirect('/users');
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await userModel.createUser(
      { username, email, passwordHash, fullName, roleId },
      getUserContext(req)
    );
    setFlash(req, 'success', `User account "${username}" created successfully.`);
    return res.redirect('/users');
  } catch (err) {
    if (err.code) {
      setFlash(req, 'danger', normalizePgError(err));
      return res.redirect('/users');
    }
    return next(err);
  }
}

async function toggleStatus(req, res, next) {
  try {
    const userId = Number(req.params.id);
    if (userId === req.session.user.user_id) {
      setFlash(req, 'warning', 'You cannot deactivate your own currently signed-in account.');
      return res.redirect('/users');
    }
    const isActive = req.body.is_active === 'true';
    const updated = await userModel.toggleUserStatus(userId, isActive, getUserContext(req));
    if (!updated) {
      setFlash(req, 'warning', 'User account not found.');
      return res.redirect('/users');
    }
    setFlash(req, 'success', `User account @${updated.username} ${updated.is_active ? 'activated' : 'deactivated'}.`);
    return res.redirect('/users');
  } catch (err) {
    return next(err);
  }
}

module.exports = { index, create, toggleStatus };
