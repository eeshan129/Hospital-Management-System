const { query } = require('../config/database');

async function getDashboardData() {
  const [
    kpisRes,
    monthlyApptsRes,
    doctorRevenueRes,
    recentApptsRes,
    topDiagnosesRes,
    pendingDuesRes
  ] = await Promise.all([
    query(`
      SELECT
        (SELECT COUNT(*)::INT FROM patients) AS total_patients,
        (SELECT COUNT(*)::INT FROM doctors) AS total_doctors,
        (SELECT COUNT(*)::INT FROM staff WHERE status = 'Active') AS total_staff,
        (SELECT COUNT(*)::INT FROM appointments) AS total_appointments,
        (SELECT COUNT(*)::INT FROM appointments WHERE appointment_date = CURRENT_DATE) AS today_appointments,
        (SELECT COUNT(*)::INT FROM appointments WHERE status IN ('Scheduled', 'Confirmed')) AS pending_appointments,
        (SELECT COALESCE(SUM(paid_amount), 0.00) FROM bills WHERE status <> 'Cancelled') AS total_revenue,
        (SELECT COALESCE(SUM(total_amount - paid_amount), 0.00) FROM bills WHERE status IN ('Unpaid', 'Partial')) AS pending_dues,
        (SELECT COUNT(*)::INT FROM bills WHERE status IN ('Unpaid', 'Partial')) AS pending_bills_count,
        (SELECT COUNT(*)::INT FROM medicines WHERE stock_quantity > 0) AS available_medicines,
        (SELECT COUNT(*)::INT FROM medicines WHERE stock_quantity <= reorder_level) AS low_stock_medicines
    `),
    query(`
      WITH months AS (
        SELECT generate_series(
          DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '5 months',
          DATE_TRUNC('month', CURRENT_DATE),
          INTERVAL '1 month'
        )::DATE AS month_start
      )
      SELECT
        TO_CHAR(m.month_start, 'Mon') AS month_label,
        COUNT(a.appointment_id)::INT AS appointment_count
      FROM months m
      LEFT JOIN appointments a
        ON DATE_TRUNC('month', a.appointment_date) = m.month_start
      GROUP BY m.month_start
      ORDER BY m.month_start ASC
    `),
    query(`
      SELECT
        d.doctor_id,
        d.full_name AS doctor_name,
        dept.department_name,
        COALESCE(SUM(b.paid_amount), 0.00) AS revenue
      FROM doctors d
      INNER JOIN departments dept ON d.department_id = dept.department_id
      LEFT JOIN appointments a ON a.doctor_id = d.doctor_id
      LEFT JOIN bills b ON b.appointment_id = a.appointment_id AND b.status <> 'Cancelled'
      GROUP BY d.doctor_id, d.full_name, dept.department_name
      ORDER BY revenue DESC, d.full_name ASC
      LIMIT 5
    `),
    query(`
      SELECT
        appointment_id,
        appointment_code,
        appointment_date,
        appointment_time,
        status,
        patient_id,
        patient_name,
        doctor_name,
        invoice_number,
        bill_total,
        bill_status
      FROM vw_patient_appointment_history
      ORDER BY appointment_date DESC, appointment_time DESC
      LIMIT 6
    `),
    query(`
      SELECT diagnosis, COUNT(*)::INT AS case_count
      FROM medical_records
      GROUP BY diagnosis
      ORDER BY case_count DESC, diagnosis ASC
      LIMIT 5
    `),
    query(`
      SELECT bill_id, invoice_number, patient_name, patient_phone, balance_due, status, days_overdue
      FROM vw_outstanding_bills
      ORDER BY balance_due DESC
      LIMIT 5
    `)
  ]);

  const kpis = kpisRes.rows[0];
  const monthlyAppointments = monthlyApptsRes.rows;
  const maxMonthCount = Math.max(...monthlyAppointments.map((m) => m.appointment_count), 1);

  const doctorRevenue = doctorRevenueRes.rows.map((r) => ({
    ...r,
    revenueNum: Number(r.revenue || 0)
  }));
  const maxDocRevenue = Math.max(...doctorRevenue.map((d) => d.revenueNum), 1);

  return {
    kpis,
    monthlyAppointments: monthlyAppointments.map((m) => ({
      ...m,
      barPercent: Math.max(Math.round((m.appointment_count / maxMonthCount) * 100), m.appointment_count > 0 ? 15 : 6)
    })),
    doctorRevenue: doctorRevenue.map((d) => ({
      ...d,
      barPercent: Math.round((d.revenueNum / maxDocRevenue) * 100)
    })),
    recentAppointments: recentApptsRes.rows,
    topDiagnoses: topDiagnosesRes.rows,
    pendingDues: pendingDuesRes.rows
  };
}

module.exports = { getDashboardData };
