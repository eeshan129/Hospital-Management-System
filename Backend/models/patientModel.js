const { query, queryWithUser } = require('../config/database');

async function listPatients({ search = '', gender = '', bloodGroup = '' } = {}) {
  const conditions = [];
  const params = [];

  if (search) {
    params.push(`%${search.trim()}%`);
    const idx = params.length;
    conditions.push(`(p.patient_code ILIKE $${idx} OR p.full_name ILIKE $${idx} OR p.phone ILIKE $${idx})`);
  }
  if (gender) {
    params.push(gender);
    conditions.push(`p.gender = $${params.length}`);
  }
  if (bloodGroup) {
    params.push(bloodGroup);
    conditions.push(`p.blood_group = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const res = await query(
    `SELECT p.*,
            (SELECT COUNT(*)::INT FROM appointments a WHERE a.patient_id = p.patient_id) AS appointment_count,
            (SELECT COUNT(*)::INT FROM medical_records mr WHERE mr.patient_id = p.patient_id) AS record_count
     FROM patients p
     ${whereClause}
     ORDER BY p.created_at DESC, p.patient_id DESC`,
    params
  );
  return res.rows;
}

async function getPatientById(patientId) {
  const patientRes = await query('SELECT * FROM patients WHERE patient_id = $1', [patientId]);
  if (patientRes.rowCount === 0) return null;

  const [apptsRes, recordsRes, prescriptionsRes, billsRes] = await Promise.all([
    query(
      `SELECT * FROM vw_patient_appointment_history
       WHERE patient_id = $1
       ORDER BY appointment_date DESC, appointment_time DESC`,
      [patientId]
    ),
    query(
      `SELECT mr.*, d.full_name AS doctor_name, dept.department_name
       FROM medical_records mr
       INNER JOIN doctors d ON mr.doctor_id = d.doctor_id
       INNER JOIN departments dept ON d.department_id = dept.department_id
       WHERE mr.patient_id = $1
       ORDER BY mr.visit_date DESC, mr.record_id DESC`,
      [patientId]
    ),
    query(
      `SELECT pr.*, d.full_name AS doctor_name
       FROM prescriptions pr
       INNER JOIN doctors d ON pr.doctor_id = d.doctor_id
       WHERE pr.patient_id = $1
       ORDER BY pr.prescribed_date DESC, pr.prescription_id DESC`,
      [patientId]
    ),
    query(
      `SELECT * FROM bills WHERE patient_id = $1 ORDER BY bill_date DESC, bill_id DESC`,
      [patientId]
    )
  ]);

  return {
    patient: patientRes.rows[0],
    appointments: apptsRes.rows,
    medicalRecords: recordsRes.rows,
    prescriptions: prescriptionsRes.rows,
    bills: billsRes.rows
  };
}

async function createPatient(data, userContext) {
  const res = await queryWithUser(
    `INSERT INTO patients (
      full_name, date_of_birth, gender, blood_group, phone, email, address,
      emergency_contact_name, emergency_contact_phone, allergies
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    RETURNING *`,
    [
      data.full_name,
      data.date_of_birth,
      data.gender,
      data.blood_group || null,
      data.phone,
      data.email || null,
      data.address,
      data.emergency_contact_name || null,
      data.emergency_contact_phone || null,
      data.allergies || null
    ],
    userContext
  );
  return res.rows[0];
}

async function updatePatient(patientId, data, userContext) {
  const res = await queryWithUser(
    `UPDATE patients
     SET full_name = $1,
         date_of_birth = $2,
         gender = $3,
         blood_group = $4,
         phone = $5,
         email = $6,
         address = $7,
         emergency_contact_name = $8,
         emergency_contact_phone = $9,
         allergies = $10
     WHERE patient_id = $11
     RETURNING *`,
    [
      data.full_name,
      data.date_of_birth,
      data.gender,
      data.blood_group || null,
      data.phone,
      data.email || null,
      data.address,
      data.emergency_contact_name || null,
      data.emergency_contact_phone || null,
      data.allergies || null,
      patientId
    ],
    userContext
  );
  return res.rows[0] || null;
}

async function deletePatient(patientId, userContext) {
  const res = await queryWithUser(
    'DELETE FROM patients WHERE patient_id = $1 RETURNING patient_id, patient_code, full_name',
    [patientId],
    userContext
  );
  return res.rows[0] || null;
}

module.exports = {
  listPatients,
  getPatientById,
  createPatient,
  updatePatient,
  deletePatient
};
