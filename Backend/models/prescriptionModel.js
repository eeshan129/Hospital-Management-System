const { query, withTransaction } = require('../config/database');

async function listPrescriptions({ search = '', status = '' } = {}) {
  const conditions = [];
  const params = [];

  if (search) {
    params.push(`%${search.trim()}%`);
    const idx = params.length;
    conditions.push(`(pr.prescription_code ILIKE $${idx} OR p.full_name ILIKE $${idx} OR p.patient_code ILIKE $${idx} OR d.full_name ILIKE $${idx})`);
  }
  if (status) {
    params.push(status);
    conditions.push(`pr.status = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const res = await query(
    `SELECT pr.*, p.patient_code, p.full_name AS patient_name,
            d.full_name AS doctor_name,
            COUNT(pi.prescription_item_id)::INT AS item_count
     FROM prescriptions pr
     INNER JOIN patients p ON pr.patient_id = p.patient_id
     INNER JOIN doctors d ON pr.doctor_id = d.doctor_id
     LEFT JOIN prescription_items pi ON pi.prescription_id = pr.prescription_id
     ${whereClause}
     GROUP BY pr.prescription_id, p.patient_code, p.full_name, d.full_name
     ORDER BY pr.prescribed_date DESC, pr.prescription_id DESC`,
    params
  );
  return res.rows;
}

async function getPrescriptionById(prescriptionId) {
  const headerRes = await query(
    `SELECT pr.*, p.patient_code, p.full_name AS patient_name, p.phone AS patient_phone, p.allergies,
            d.full_name AS doctor_name, d.specialization, dept.department_name,
            mr.diagnosis
     FROM prescriptions pr
     INNER JOIN patients p ON pr.patient_id = p.patient_id
     INNER JOIN doctors d ON pr.doctor_id = d.doctor_id
     INNER JOIN departments dept ON d.department_id = dept.department_id
     LEFT JOIN medical_records mr ON pr.medical_record_id = mr.record_id
     WHERE pr.prescription_id = $1`,
    [prescriptionId]
  );
  if (headerRes.rowCount === 0) return null;

  const itemsRes = await query(
    `SELECT pi.*, m.medicine_code, m.medicine_name, m.unit, m.unit_price, m.stock_quantity
     FROM prescription_items pi
     INNER JOIN medicines m ON pi.medicine_id = m.medicine_id
     WHERE pi.prescription_id = $1
     ORDER BY pi.prescription_item_id ASC`,
    [prescriptionId]
  );

  return {
    prescription: headerRes.rows[0],
    items: itemsRes.rows
  };
}

async function createPrescription(data, items, userContext) {
  return withTransaction(async (client) => {
    const rxRes = await client.query(
      `INSERT INTO prescriptions (patient_id, doctor_id, medical_record_id, prescribed_date, notes, status)
       VALUES ($1, $2, $3, $4, $5, 'Pending')
       RETURNING *`,
      [
        data.patient_id,
        data.doctor_id,
        data.medical_record_id || null,
        data.prescribed_date,
        data.notes || null
      ]
    );
    const rx = rxRes.rows[0];

    for (const item of items) {
      await client.query(
        `INSERT INTO prescription_items (
          prescription_id, medicine_id, dosage, frequency, duration_days, quantity, instructions
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          rx.prescription_id,
          item.medicine_id,
          item.dosage,
          item.frequency,
          item.duration_days,
          item.quantity,
          item.instructions || null
        ]
      );
    }
    return rx;
  }, userContext);
}

async function addPrescriptionItem(prescriptionId, item, userContext) {
  return withTransaction(async (client) => {
    const rxRes = await client.query('SELECT status FROM prescriptions WHERE prescription_id = $1 FOR UPDATE', [prescriptionId]);
    if (rxRes.rowCount === 0) throw new Error('Prescription not found.');
    if (rxRes.rows[0].status !== 'Pending') {
      throw new Error('Cannot add items to a prescription that is already Dispensed or Cancelled.');
    }

    const res = await client.query(
      `INSERT INTO prescription_items (
        prescription_id, medicine_id, dosage, frequency, duration_days, quantity, instructions
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *`,
      [
        prescriptionId,
        item.medicine_id,
        item.dosage,
        item.frequency,
        item.duration_days,
        item.quantity,
        item.instructions || null
      ]
    );
    return res.rows[0];
  }, userContext);
}

async function dispensePrescription(prescriptionId, userContext) {
  return withTransaction(async (client) => {
    const rxRes = await client.query(
      'SELECT * FROM prescriptions WHERE prescription_id = $1 FOR UPDATE',
      [prescriptionId]
    );
    if (rxRes.rowCount === 0) throw new Error('Prescription not found.');
    const rx = rxRes.rows[0];
    if (rx.status !== 'Pending') {
      throw new Error(`Prescription ${rx.prescription_code} cannot be dispensed because its status is ${rx.status}.`);
    }

    const itemsRes = await client.query(
      'SELECT * FROM prescription_items WHERE prescription_id = $1 ORDER BY medicine_id ASC',
      [prescriptionId]
    );
    if (itemsRes.rowCount === 0) {
      throw new Error('Cannot dispense a prescription with zero medicine items.');
    }

    // Each inventory_transactions row fires trg_inventory_apply_stock:
    // if ANY medicine has insufficient stock, the trigger raises an exception and the whole transaction rolls back!
    for (const item of itemsRes.rows) {
      await client.query(
        `INSERT INTO inventory_transactions (
          medicine_id, performed_by_user_id, prescription_id, transaction_type, quantity_change, reference_note
        ) VALUES ($1, $2, $3, 'DISPENSE', $4, $5)`,
        [
          item.medicine_id,
          userContext ? userContext.user_id : null,
          prescriptionId,
          -Math.abs(item.quantity),
          `Dispensed for ${rx.prescription_code}`
        ]
      );
    }

    const updRes = await client.query(
      "UPDATE prescriptions SET status = 'Dispensed' WHERE prescription_id = $1 RETURNING *",
      [prescriptionId]
    );
    return updRes.rows[0];
  }, userContext);
}

async function cancelPrescription(prescriptionId, userContext) {
  return withTransaction(async (client) => {
    const rxRes = await client.query(
      'SELECT * FROM prescriptions WHERE prescription_id = $1 FOR UPDATE',
      [prescriptionId]
    );
    if (rxRes.rowCount === 0) throw new Error('Prescription not found.');
    if (rxRes.rows[0].status === 'Dispensed') {
      throw new Error('Cannot cancel an already dispensed prescription.');
    }
    const updRes = await client.query(
      "UPDATE prescriptions SET status = 'Cancelled' WHERE prescription_id = $1 RETURNING *",
      [prescriptionId]
    );
    return updRes.rows[0];
  }, userContext);
}

module.exports = {
  listPrescriptions,
  getPrescriptionById,
  createPrescription,
  addPrescriptionItem,
  dispensePrescription,
  cancelPrescription
};
