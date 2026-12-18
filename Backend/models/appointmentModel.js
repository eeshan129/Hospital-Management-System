const { query, withTransaction } = require('../config/database');
const { isPositiveInt, isValidDate } = require('../utils/validators');

async function listAppointments({ search = '', status = '', date = '', doctorId = '' } = {}) {
  const conditions = [];
  const params = [];

  if (search) {
    params.push(`%${search.trim()}%`);
    const idx = params.length;
    conditions.push(`(appointment_code ILIKE $${idx} OR patient_name ILIKE $${idx} OR doctor_name ILIKE $${idx})`);
  }
  if (status) {
    params.push(status);
    conditions.push(`status = $${params.length}`);
  }
  if (date && isValidDate(date)) {
    params.push(date);
    conditions.push(`appointment_date = $${params.length}`);
  }
  if (doctorId && isPositiveInt(doctorId)) {
    params.push(Number(doctorId));
    conditions.push(`doctor_id = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const res = await query(
    `SELECT * FROM vw_patient_appointment_history
     ${whereClause}
     ORDER BY appointment_date DESC, appointment_time DESC`,
    params
  );
  return res.rows;
}

async function getAppointmentById(appointmentId) {
  const res = await query(
    'SELECT * FROM vw_patient_appointment_history WHERE appointment_id = $1',
    [appointmentId]
  );
  return res.rows[0] || null;
}

async function bookAppointment(data, userContext) {
  return withTransaction(async (client) => {
    const availRes = await client.query(
      'SELECT fn_check_appointment_availability($1, $2::DATE, $3::TIME, NULL) AS available',
      [data.doctor_id, data.appointment_date, data.appointment_time]
    );
    if (!availRes.rows[0].available) {
      const docRes = await client.query(
        'SELECT full_name, is_available, shift_start, shift_end FROM doctors WHERE doctor_id = $1',
        [data.doctor_id]
      );
      if (docRes.rowCount === 0) {
        throw new Error('Selected doctor does not exist.');
      }
      const doc = docRes.rows[0];
      if (!doc.is_available) {
        throw new Error(`${doc.full_name} is currently marked unavailable for appointments.`);
      }
      throw new Error(
        `Slot unavailable for ${doc.full_name}. Ensure time is within shift (${doc.shift_start.slice(0, 5)} - ${doc.shift_end.slice(0, 5)}) and not already booked.`
      );
    }

    const insertRes = await client.query(
      `INSERT INTO appointments (
        patient_id, doctor_id, booked_by_user_id, appointment_date, appointment_time, reason, status, notes
      ) VALUES ($1, $2, $3, $4, $5, $6, 'Scheduled', $7)
      RETURNING *`,
      [
        data.patient_id,
        data.doctor_id,
        userContext ? userContext.user_id : null,
        data.appointment_date,
        data.appointment_time,
        data.reason,
        data.notes || null
      ]
    );
    return insertRes.rows[0];
  }, userContext);
}

async function rescheduleAppointment(appointmentId, { appointment_date, appointment_time, notes }, userContext) {
  return withTransaction(async (client) => {
    const existingRes = await client.query(
      'SELECT * FROM appointments WHERE appointment_id = $1 FOR UPDATE',
      [appointmentId]
    );
    if (existingRes.rowCount === 0) {
      throw new Error('Appointment not found.');
    }
    const existing = existingRes.rows[0];
    if (['Completed', 'Cancelled'].includes(existing.status)) {
      throw new Error(`Cannot reschedule an appointment that is already ${existing.status}.`);
    }

    const availRes = await client.query(
      'SELECT fn_check_appointment_availability($1, $2::DATE, $3::TIME, $4) AS available',
      [existing.doctor_id, appointment_date, appointment_time, appointmentId]
    );
    if (!availRes.rows[0].available) {
      throw new Error('Doctor is unavailable or already booked at the requested new date/time.');
    }

    const updRes = await client.query(
      `UPDATE appointments
       SET appointment_date = $1,
           appointment_time = $2,
           status = 'Scheduled',
           notes = COALESCE($3, notes)
       WHERE appointment_id = $4
       RETURNING *`,
      [appointment_date, appointment_time, notes || null, appointmentId]
    );
    return updRes.rows[0];
  }, userContext);
}

async function updateAppointmentStatus(appointmentId, status, notes, userContext) {
  return withTransaction(async (client) => {
    const existingRes = await client.query(
      'SELECT * FROM appointments WHERE appointment_id = $1 FOR UPDATE',
      [appointmentId]
    );
    if (existingRes.rowCount === 0) {
      throw new Error('Appointment not found.');
    }
    const existing = existingRes.rows[0];
    if (existing.status === 'Completed' && status !== 'Completed') {
      throw new Error('Cannot change status of an already Completed appointment.');
    }
    if (['Cancelled', 'No-Show'].includes(existing.status) && ['Scheduled', 'Confirmed'].includes(status)) {
      const availRes = await client.query(
        'SELECT fn_check_appointment_availability($1, $2::DATE, $3::TIME, $4) AS available',
        [existing.doctor_id, existing.appointment_date, existing.appointment_time, appointmentId]
      );
      if (!availRes.rows[0].available) {
        throw new Error('Cannot reopen appointment: doctor is unavailable or the time slot is already booked.');
      }
    }
    const updRes = await client.query(
      `UPDATE appointments
       SET status = $1,
           notes = COALESCE($2, notes)
       WHERE appointment_id = $3
       RETURNING *`,
      [status, notes || null, appointmentId]
    );
    return updRes.rows[0];
  }, userContext);
}

module.exports = {
  listAppointments,
  getAppointmentById,
  bookAppointment,
  rescheduleAppointment,
  updateAppointmentStatus
};
