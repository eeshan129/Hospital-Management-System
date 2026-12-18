const { normalizePgError } = require('../utils/validators');

function validateIdParam(req, res, next, val) {
  const num = Number(val);
  if (!Number.isInteger(num) || num <= 0) {
    return res.status(404).render('errors/404', {
      title: 'Record Not Found',
      requestedUrl: req.originalUrl
    });
  }
  return next();
}

function notFoundHandler(req, res) {
  res.status(404).render('errors/404', {
    title: 'Page Not Found',
    requestedUrl: req.originalUrl
  });
}

function globalErrorHandler(err, req, res, next) {
  console.error('Unhandled application error:', err.message);
  if (res.headersSent) {
    return next(err);
  }
  const safeMessage = process.env.NODE_ENV === 'production'
    ? 'An unexpected server error occurred. Please try again.'
    : normalizePgError(err);

  return res.status(err.status || 500).render('errors/500', {
    title: 'Server Error',
    errorMessage: safeMessage
  });
}

module.exports = {
  validateIdParam,
  notFoundHandler,
  globalErrorHandler
};
