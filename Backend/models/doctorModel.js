const { query, queryWithUser } = require('../config/database');
const { isPositiveInt } = require('../utils/validators');

async function listDoctors({ search = '', departmentId = '', availableOnly = '' } = {}) {
  const conditions = [];
  const params = [];

  if (search) {
    params.push(`%${search.trim()}%`);
    const idx = params.length;
    conditions.push(`(d.doctor_code ILIKE $${idx} OR d.full_name ILIKE $${idx} OR d.specialization ILIKE $${idx})`);
  }
  if (departmentId && isPositiveInt(departmentId)) {
    params.push(Number(departmentId));
    conditions.push(`d.department_id = $${params.length}`);
  }
  if (availableOnly === '1') {
    conditions.push('d.is_available = TRUE');
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const res = await query(
    `SELECT d.*, dept.department_name,
            (SELECT COUNT(*)::INT FROM appointments a
             WHERE a.doctor_id = d.doctor_id AND a.status IN ('Scheduled', 'Confirmed')) AS active_appointments
     FROM doctors d
     INNER JOIN departments dept ON d.department_id = dept.department_id
     ${whereClause}
     ORDER BY d.full_name ASC`,
    params
  );
  return res.rows;
}

async function getDoctorById(doctorId) {
  const docRes = await query(
    `SELECT d.*, dept.department_name
     FROM doctors d
     INNER JOIN departments dept ON d.department_id = dept.department_id
     WHERE d.doctor_id = $1`,
    [doctorId]
  );
  if (docRes.rowCount === 0) return null;

  const scheduleRes = await query(
    `SELECT appointment_id, appointment_code, appointment_date, appointment_time,
            appointment_status, patient_id, patient_code, patient_name
     FROM vw_doctor_schedules
     WHERE doctor_id = $1 AND appointment_id IS NOT NULL
     ORDER BY appointment_date DESC, appointment_time DESC
     LIMIT 20`,
    [doctorId]
  );

  return {
    doctor: docRes.rows[0],
    schedule: scheduleRes.rows
  };
}

async function generateNextDoctorCode() {
  const res = await query("SELECT nextval('doctor_code_seq') AS next_num");
  const num = String(res.rows[0].next_num).padStart(3, '0');
  return `DOC-${num}`;
}

async function createDoctor(data, userContext) {
  const doctorCode = data.doctor_code || (await generateNextDoctorCode());
  const res = await queryWithUser(
    `INSERT INTO doctors (
      doctor_code, department_id, full_name, specialization, qualification,
      license_number, phone, email, consultation_fee, available_days, shift_start, shift_end, is_available
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
    RETURNING *`,
    [
      doctorCode,
      data.department_id,
      data.full_name,
      data.specialization,
      data.qualification,
      data.license_number,
      data.phone,
      data.email,
      data.consultation_fee,
      data.available_days,
      data.shift_start,
      data.shift_end,
      data.is_available
    ],
    userContext
  );
  return res.rows[0];
}

async function updateDoctor(doctorId, data, userContext) {
  const res = await queryWithUser(
    `UPDATE doctors
     SET department_id = $1,
         full_name = $2,
         specialization = $3,
         qualification = $4,
         license_number = $5,
         phone = $6,
         email = $7,
         consultation_fee = $8,
         available_days = $9,
         shift_start = $10,
         shift_end = $11,
         is_available = $12
     WHERE doctor_id = $13
     RETURNING *`,
    [
      data.department_id,
      data.full_name,
      data.specialization,
      data.qualification,
      data.license_number,
      data.phone,
      data.email,
      data.consultation_fee,
      data.available_days,
      data.shift_start,
      data.shift_end,
      data.is_available,
      doctorId
    ],
    userContext
  );
  return res.rows[0] || null;
}

module.exports = {
  listDoctors,
  getDoctorById,
  createDoctor,
  updateDoctor
};
