const dashboardModel = require('../models/dashboardModel');

async function showDashboard(req, res, next) {
  try {
    const data = await dashboardModel.getDashboardData();
    return res.render('dashboard/index', {
      title: 'Dashboard - CityCare HMS',
      ...data
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { showDashboard };
