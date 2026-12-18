const { query, queryWithUser } = require('../config/database');
const { isPositiveInt } = require('../utils/validators');

async function listMedicalRecords({ search = '', patientId = '' } = {}) {
  const conditions = [];
  const params = [];

  if (search) {
    params.push(`%${search.trim()}%`);
    const idx = params.length;
    conditions.push(`(p.full_name ILIKE $${idx} OR p.patient_code ILIKE $${idx} OR mr.diagnosis ILIKE $${idx} OR d.full_name ILIKE $${idx})`);
  }
  if (patientId && isPositiveInt(patientId)) {
    params.push(Number(patientId));
    conditions.push(`mr.patient_id = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const res = await query(
    `SELECT mr.*, p.patient_code, p.full_name AS patient_name,
            d.full_name AS doctor_name, dept.department_name,
            a.appointment_code
     FROM medical_records mr
     INNER JOIN patients p ON mr.patient_id = p.patient_id
     INNER JOIN doctors d ON mr.doctor_id = d.doctor_id
     INNER JOIN departments dept ON d.department_id = dept.department_id
     LEFT JOIN appointments a ON mr.appointment_id = a.appointment_id
     ${whereClause}
     ORDER BY mr.visit_date DESC, mr.record_id DESC`,
    params
  );
  return res.rows;
}

async function getMedicalRecordById(recordId) {
  const res = await query(
    `SELECT mr.*, p.patient_code, p.full_name AS patient_name, p.gender, p.blood_group, p.allergies,
            d.full_name AS doctor_name, d.specialization, dept.department_name,
            a.appointment_code
     FROM medical_records mr
     INNER JOIN patients p ON mr.patient_id = p.patient_id
     INNER JOIN doctors d ON mr.doctor_id = d.doctor_id
     INNER JOIN departments dept ON d.department_id = dept.department_id
     LEFT JOIN appointments a ON mr.appointment_id = a.appointment_id
     WHERE mr.record_id = $1`,
    [recordId]
  );
  return res.rows[0] || null;
}

async function createMedicalRecord(data, userContext) {
  const res = await queryWithUser(
    `INSERT INTO medical_records (
      patient_id, doctor_id, appointment_id, visit_date, symptoms, diagnosis, treatment_notes, follow_up_date
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    RETURNING *`,
    [
      data.patient_id,
      data.doctor_id,
      data.appointment_id || null,
      data.visit_date,
      data.symptoms,
      data.diagnosis,
      data.treatment_notes,
      data.follow_up_date || null
    ],
    userContext
  );
  return res.rows[0];
}

async function updateMedicalRecord(recordId, data, userContext) {
  const res = await queryWithUser(
    `UPDATE medical_records
     SET visit_date = $1,
         symptoms = $2,
         diagnosis = $3,
         treatment_notes = $4,
         follow_up_date = $5
     WHERE record_id = $6
     RETURNING *`,
    [
      data.visit_date,
      data.symptoms,
      data.diagnosis,
      data.treatment_notes,
      data.follow_up_date || null,
      recordId
    ],
    userContext
  );
  return res.rows[0] || null;
}

module.exports = {
  listMedicalRecords,
  getMedicalRecordById,
  createMedicalRecord,
  updateMedicalRecord
};
