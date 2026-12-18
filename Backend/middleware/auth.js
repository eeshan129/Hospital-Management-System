const crypto = require('crypto');
const { formatCurrency, formatDate, formatDateTime } = require('../utils/validators');

const ROLE_MODULES = {
  Administrator: [
    'dashboard', 'patients', 'doctors', 'departments', 'appointments',
    'medical-records', 'prescriptions', 'pharmacy', 'billing', 'staff',
    'reports', 'audit-logs', 'users'
  ],
  Doctor: [
    'dashboard', 'patients', 'doctors', 'departments', 'appointments',
    'medical-records', 'prescriptions', 'pharmacy', 'reports'
  ],
  Receptionist: [
    'dashboard', 'patients', 'doctors', 'departments', 'appointments',
    'billing', 'reports'
  ],
  Pharmacist: [
    'dashboard', 'patients', 'prescriptions', 'pharmacy', 'billing', 'reports'
  ]
};

function getSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/'
  };
}

function generateCsrfToken() {
  return crypto.randomBytes(32).toString('hex');
}

function ensureCsrfToken(req) {
  if (!req.session) return '';
  if (!req.session.csrfToken) {
    req.session.csrfToken = generateCsrfToken();
  }
  return req.session.csrfToken;
}

function attachLocals(req, res, next) {
  const user = req.session ? req.session.user || null : null;
  const flash = req.session ? req.session.flash || null : null;
  if (req.session && req.session.flash) {
    delete req.session.flash;
  }

  res.locals.currentUser = user;
  res.locals.allowedModules = user ? (ROLE_MODULES[user.role_name] || []) : [];
  res.locals.flash = flash;
  res.locals.currentPath = req.path;
  res.locals.csrfToken = ensureCsrfToken(req);
  res.locals.formatCurrency = formatCurrency;
  res.locals.formatDate = formatDate;
  res.locals.formatDateTime = formatDateTime;
  res.locals.canAccess = (mod) => (user ? (ROLE_MODULES[user.role_name] || []).includes(mod) : false);

  const origRedirect = res.redirect.bind(res);
  res.redirect = (...args) => {
    if (req.session && req.session.flash) {
      return req.session.save((err) => {
        if (err) {
          console.error('Session save before redirect failed:', err.message);
        }
        return origRedirect(...args);
      });
    }
    return origRedirect(...args);
  };

  next();
}

function verifyCsrfToken(req, res, next) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    return next();
  }
  const sessionToken = req.session && typeof req.session.csrfToken === 'string'
    ? req.session.csrfToken
    : '';
  const bodyToken = req.body && typeof req.body._csrf === 'string'
    ? req.body._csrf
    : '';

  let valid = false;
  if (sessionToken && bodyToken && sessionToken.length === bodyToken.length) {
    try {
      valid = crypto.timingSafeEqual(
        Buffer.from(sessionToken, 'utf8'),
        Buffer.from(bodyToken, 'utf8')
      );
    } catch {
      valid = false;
    }
  }

  if (valid) return next();

  // Refresh token so subsequent form render has a valid token
  if (req.session) {
    req.session.csrfToken = generateCsrfToken();
    res.locals.csrfToken = req.session.csrfToken;
  }

  if (req.path === '/login') {
    return res.status(403).render('auth/login', {
      title: 'Sign In - CityCare HMS',
      identifier: req.body && typeof req.body.identifier === 'string' ? req.body.identifier : '',
      errorMessage: 'Your login form session expired. Please try signing in again.'
    });
  }

  return res.status(403).render('errors/403', {
    title: 'Invalid Request Token',
    requiredRoles: [],
    errorMessage: 'Security token missing or expired. Please go back, refresh the page, and submit again.'
  });
}

function setFlash(req, type, message) {
  if (req.session) {
    req.session.flash = { type, message };
  }
}

function requireAuth(req, res, next) {
  if (!req.session || !req.session.user) {
    setFlash(req, 'warning', 'Please sign in to access CityCare HMS.');
    return res.redirect('/login');
  }
  return next();
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.session || !req.session.user) {
      setFlash(req, 'warning', 'Please sign in to continue.');
      return res.redirect('/login');
    }
    if (!allowedRoles.includes(req.session.user.role_name)) {
      return res.status(403).render('errors/403', {
        title: 'Access Denied',
        requiredRoles: allowedRoles
      });
    }
    return next();
  };
}

function getUserContext(req) {
  const user = req.session && req.session.user ? req.session.user : null;
  if (!user) return null;
  return {
    user_id: user.user_id,
    username: user.username,
    role_name: user.role_name
  };
}

module.exports = {
  ROLE_MODULES,
  getSessionCookieOptions,
  generateCsrfToken,
  attachLocals,
  verifyCsrfToken,
  setFlash,
  requireAuth,
  requireRole,
  getUserContext
};
