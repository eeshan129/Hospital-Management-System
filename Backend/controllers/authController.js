const bcrypt = require('bcryptjs');
const userModel = require('../models/userModel');
const { setFlash, generateCsrfToken, getSessionCookieOptions } = require('../middleware/auth');
const { cleanString, isNonEmpty } = require('../utils/validators');

function showLogin(req, res) {
  if (req.session && req.session.user) {
    return res.redirect('/dashboard');
  }
  return res.render('auth/login', {
    title: 'Sign In - CityCare HMS',
    identifier: ''
  });
}

async function handleLogin(req, res, next) {
  try {
    const identifier = cleanString(req.body.identifier);
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!isNonEmpty(identifier) || !isNonEmpty(password)) {
      return res.status(400).render('auth/login', {
        title: 'Sign In - CityCare HMS',
        identifier,
        errorMessage: 'Please enter both your username/email and password.'
      });
    }

    const user = await userModel.findByIdentifier(identifier);
    if (!user) {
      return res.status(401).render('auth/login', {
        title: 'Sign In - CityCare HMS',
        identifier,
        errorMessage: 'Invalid username/email or password.'
      });
    }

    if (!user.is_active) {
      return res.status(403).render('auth/login', {
        title: 'Sign In - CityCare HMS',
        identifier,
        errorMessage: 'This account has been deactivated. Contact an administrator.'
      });
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).render('auth/login', {
        title: 'Sign In - CityCare HMS',
        identifier,
        errorMessage: 'Invalid username/email or password.'
      });
    }

    await userModel.recordLoginSuccess(user, req.ip);

    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.csrfToken = generateCsrfToken();
      req.session.user = {
        user_id: user.user_id,
        username: user.username,
        email: user.email,
        full_name: user.full_name,
        role_name: user.role_name,
        doctor_id: user.doctor_id || null
      };
      setFlash(req, 'success', `Welcome back, ${user.full_name} (${user.role_name}).`);
      return req.session.save((saveErr) => {
        if (saveErr) return next(saveErr);
        return res.redirect('/dashboard');
      });
    });
  } catch (err) {
    return next(err);
  }
}

async function handleLogout(req, res, next) {
  try {
    const user = req.session ? req.session.user : null;
    if (user) {
      await userModel.recordLogout(user);
    }
    if (!req.session) {
      res.clearCookie('citycare.sid', getSessionCookieOptions());
      return res.redirect('/login');
    }
    return req.session.destroy((err) => {
      if (err) return next(err);
      res.clearCookie('citycare.sid', getSessionCookieOptions());
      return res.redirect('/login');
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  showLogin,
  handleLogin,
  handleLogout
};
