const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
if (!process.env.DATABASE_URL) {
  require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
}
const express = require('express');
const ejs = require('ejs');
const session = require('express-session');
const PgSession = require('connect-pg-simple')(session);

const { pool } = require('./config/database');
const { attachLocals, verifyCsrfToken, getSessionCookieOptions } = require('./middleware/auth');
const { notFoundHandler, globalErrorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const patientRoutes = require('./routes/patientRoutes');
const doctorDeptStaffRoutes = require('./routes/doctorDeptStaffRoutes');
const clinicalRoutes = require('./routes/clinicalRoutes');
const pharmacyBillingRoutes = require('./routes/pharmacyBillingRoutes');
const reportAuditRoutes = require('./routes/reportAuditRoutes');

function resolveProjectPath(...segments) {
  const candidates = [
    path.join(__dirname, '..', ...segments),
    path.join(process.cwd(), ...segments),
    path.join(__dirname, '..', '..', ...segments)
  ];
  return candidates.find((p) => fs.existsSync(p)) || candidates[0];
}

const app = express();

// Trust first reverse proxy so secure cookies work properly over HTTPS proxies
app.set('trust proxy', 1);
app.engine('ejs', ejs.__express);
app.set('view engine', 'ejs');
app.set('views', resolveProjectPath('Frontend', 'views'));
app.disable('x-powered-by');

app.use(express.urlencoded({ extended: true }));
app.use(express.static(resolveProjectPath('Frontend', 'public')));

const sessionSecret = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

app.use(
  session({
    name: 'citycare.sid',
    store: new PgSession({
      pool,
      tableName: 'user_sessions',
      createTableIfMissing: true
    }),
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      ...getSessionCookieOptions(),
      maxAge: 1000 * 60 * 60 * 8
    }
  })
);

app.use(attachLocals);
app.use(verifyCsrfToken);

app.use('/', authRoutes);
app.use('/patients', patientRoutes);
app.use('/', doctorDeptStaffRoutes);
app.use('/', clinicalRoutes);
app.use('/', pharmacyBillingRoutes);
app.use('/', reportAuditRoutes);

app.use(notFoundHandler);
app.use(globalErrorHandler);

module.exports = app;
