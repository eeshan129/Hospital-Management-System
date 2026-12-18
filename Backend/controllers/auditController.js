const auditModel = require('../models/auditModel');
const { cleanString } = require('../utils/validators');

async function index(req, res, next) {
  try {
    const filters = {
      tableName: cleanString(req.query.tableName),
      action: cleanString(req.query.action),
      username: cleanString(req.query.username)
    };
    const logs = await auditModel.listAuditLogs(filters);
    return res.render('audit-logs/index', {
      title: 'Audit Logs - CityCare HMS',
      logs,
      filters
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { index };
