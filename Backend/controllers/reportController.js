const reportModel = require('../models/reportModel');
const { cleanString, isValidDate, getTodayLocalDate } = require('../utils/validators');

async function index(req, res, next) {
  try {
    const rawDate = cleanString(req.query.date);
    const targetDate = isValidDate(rawDate) ? rawDate : getTodayLocalDate();
    const reports = await reportModel.getReportsData(targetDate);
    return res.render('reports/index', {
      title: 'Reports & ADBMS Analytics - CityCare HMS',
      ...reports
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { index };
