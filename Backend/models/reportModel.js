const { query } = require('../config/database');
const { getTodayLocalDate } = require('../utils/validators');

async function getReportsData(targetDate = null) {
  const dateParam = targetDate || getTodayLocalDate();

  const [
    dailyAppointmentsRes,
    monthlyAppointmentsRes,
    doctorWorkloadRes,
    departmentPerfRes,
    patientStatsRes,
    revenueReportRes,
    outstandingPaymentsRes,
    pharmacyStockRes,
    lowStockRes,
    cursorAgingRes,
    cursorDoctorDailyRes,
    highValuePatientsRes
  ] = await Promise.all([
    // 1. Daily appointments
    query(
      `SELECT appointment_code, appointment_date, appointment_time, status,
              patient_code, patient_name, doctor_name, department_name, reason
       FROM vw_patient_appointment_history
       WHERE appointment_date = $1::DATE
       ORDER BY appointment_time ASC`,
      [dateParam]
    ),
    // 2. Monthly appointments
    query(`
      SELECT
        TO_CHAR(DATE_TRUNC('month', appointment_date), 'YYYY-MM') AS month_key,
        TO_CHAR(DATE_TRUNC('month', appointment_date), 'Mon YYYY') AS month_label,
        COUNT(*)::INT AS total_count,
        COUNT(*) FILTER (WHERE status = 'Completed')::INT AS completed_count,
        COUNT(*) FILTER (WHERE status IN ('Scheduled', 'Confirmed'))::INT AS pending_count,
        COUNT(*) FILTER (WHERE status IN ('Cancelled', 'No-Show'))::INT AS cancelled_count
      FROM appointments
      GROUP BY DATE_TRUNC('month', appointment_date)
      ORDER BY DATE_TRUNC('month', appointment_date) DESC
      LIMIT 12
    `),
    // 3. Doctor workload (multi-table LEFT JOIN + aggregation)
    query(`
      SELECT
        d.doctor_code,
        d.full_name AS doctor_name,
        d.specialization,
        dept.department_name,
        COUNT(a.appointment_id)::INT AS total_appointments,
        COUNT(a.appointment_id) FILTER (WHERE a.status = 'Completed')::INT AS completed_appointments,
        COUNT(a.appointment_id) FILTER (WHERE a.status IN ('Scheduled', 'Confirmed'))::INT AS upcoming_appointments,
        COALESCE(SUM(b.paid_amount), 0.00) AS collected_revenue
      FROM doctors d
      INNER JOIN departments dept ON d.department_id = dept.department_id
      LEFT JOIN appointments a ON a.doctor_id = d.doctor_id
      LEFT JOIN bills b ON b.appointment_id = a.appointment_id AND b.status <> 'Cancelled'
      GROUP BY d.doctor_id, d.doctor_code, d.full_name, d.specialization, dept.department_name
      ORDER BY total_appointments DESC, collected_revenue DESC
    `),
    // 4. Department performance (RIGHT JOIN with pre-aggregated metrics to prevent fan-out)
    query(`
      SELECT
        dept.department_code,
        dept.department_name,
        dept.floor_location,
        COALESCE(doc_agg.doctor_count, 0)::INT AS doctor_count,
        COALESCE(stf_agg.staff_count, 0)::INT AS staff_count,
        COALESCE(appt_agg.appointment_count, 0)::INT AS appointment_count,
        COALESCE(rev_agg.total_revenue, 0.00) AS total_revenue
      FROM (
        SELECT d.department_id, COUNT(a.appointment_id)::INT AS appointment_count
        FROM appointments a
        INNER JOIN doctors d ON a.doctor_id = d.doctor_id
        GROUP BY d.department_id
      ) appt_agg
      RIGHT JOIN departments dept ON appt_agg.department_id = dept.department_id
      LEFT JOIN (
        SELECT department_id, COUNT(*)::INT AS doctor_count
        FROM doctors
        GROUP BY department_id
      ) doc_agg ON doc_agg.department_id = dept.department_id
      LEFT JOIN (
        SELECT department_id, COUNT(*)::INT AS staff_count
        FROM staff
        GROUP BY department_id
      ) stf_agg ON stf_agg.department_id = dept.department_id
      LEFT JOIN (
        SELECT d2.department_id, COALESCE(SUM(b2.paid_amount), 0.00) AS total_revenue
        FROM doctors d2
        INNER JOIN appointments a2 ON a2.doctor_id = d2.doctor_id
        INNER JOIN bills b2 ON b2.appointment_id = a2.appointment_id AND b2.status <> 'Cancelled'
        GROUP BY d2.department_id
      ) rev_agg ON rev_agg.department_id = dept.department_id
      ORDER BY total_revenue DESC, appointment_count DESC, dept.department_name ASC
    `),
    // 5. Patient statistics
    query(`
      SELECT
        COUNT(*)::INT AS total_patients,
        COUNT(*) FILTER (WHERE gender = 'Male')::INT AS male_count,
        COUNT(*) FILTER (WHERE gender = 'Female')::INT AS female_count,
        COUNT(*) FILTER (WHERE gender = 'Other')::INT AS other_count,
        ROUND(AVG(EXTRACT(YEAR FROM AGE(CURRENT_DATE, date_of_birth)))::NUMERIC, 1) AS average_age
      FROM patients
    `),
    // 6. Revenue report by month & payment method
    query(`
      SELECT
        TO_CHAR(DATE_TRUNC('month', payment_date), 'Mon YYYY') AS month_label,
        payment_method,
        COUNT(*)::INT AS payment_count,
        COALESCE(SUM(amount), 0.00) AS total_collected
      FROM payments
      GROUP BY DATE_TRUNC('month', payment_date), payment_method
      ORDER BY DATE_TRUNC('month', payment_date) DESC, total_collected DESC
    `),
    // 7. Outstanding payments (view)
    query('SELECT * FROM vw_outstanding_bills ORDER BY days_overdue DESC, balance_due DESC'),
    // 8. Pharmacy stock (view)
    query('SELECT * FROM vw_pharmacy_stock_status ORDER BY medicine_name ASC'),
    // 9. Low-stock & expiring medicines (view)
    query(`
      SELECT * FROM vw_pharmacy_stock_status
      WHERE stock_status IN ('Low Stock', 'Out of Stock')
         OR expiry_status IN ('Expiring Soon', 'Expired')
      ORDER BY stock_quantity ASC, expiry_date ASC
    `),
    // 10. PL/pgSQL Cursor #1: Bill aging cursor
    query('SELECT * FROM fn_cursor_outstanding_bill_aging()'),
    // 11. PL/pgSQL Cursor #2: Daily doctor summary cursor
    query('SELECT * FROM fn_cursor_daily_doctor_summary($1::DATE)', [dateParam]),
    // 12. Subquery report: Above-average billing patients
    query(`
      SELECT
        p.patient_code,
        p.full_name,
        (SELECT COALESCE(SUM(b.total_amount), 0.00) FROM bills b WHERE b.patient_id = p.patient_id AND b.status <> 'Cancelled') AS total_billed,
        (SELECT COUNT(*)::INT FROM appointments a WHERE a.patient_id = p.patient_id) AS visit_count
      FROM patients p
      WHERE (
        SELECT COALESCE(SUM(b.total_amount), 0.00)
        FROM bills b
        WHERE b.patient_id = p.patient_id AND b.status <> 'Cancelled'
      ) >= (
        SELECT COALESCE(AVG(pt_total), 0.00)
        FROM (
          SELECT SUM(total_amount) AS pt_total
          FROM bills
          WHERE status <> 'Cancelled'
          GROUP BY patient_id
        ) avg_sub
      )
      ORDER BY total_billed DESC
    `)
  ]);

  return {
    targetDate: dateParam,
    dailyAppointments: dailyAppointmentsRes.rows,
    monthlyAppointments: monthlyAppointmentsRes.rows,
    doctorWorkload: doctorWorkloadRes.rows,
    departmentPerformance: departmentPerfRes.rows,
    patientStats: patientStatsRes.rows[0],
    revenueReport: revenueReportRes.rows,
    outstandingPayments: outstandingPaymentsRes.rows,
    pharmacyStock: pharmacyStockRes.rows,
    lowStockMedicines: lowStockRes.rows,
    cursorBillAging: cursorAgingRes.rows,
    cursorDoctorDaily: cursorDoctorDailyRes.rows,
    highValuePatients: highValuePatientsRes.rows
  };
}

module.exports = { getReportsData };
