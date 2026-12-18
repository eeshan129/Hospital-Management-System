const { query, withTransaction } = require('../config/database');

async function listBills({ search = '', status = '' } = {}) {
  const conditions = [];
  const params = [];

  if (search) {
    params.push(`%${search.trim()}%`);
    const idx = params.length;
    conditions.push(`(b.invoice_number ILIKE $${idx} OR p.full_name ILIKE $${idx} OR p.patient_code ILIKE $${idx})`);
  }
  if (status) {
    params.push(status);
    conditions.push(`b.status = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const res = await query(
    `SELECT b.*, (b.total_amount - b.paid_amount) AS balance_due,
            p.patient_code, p.full_name AS patient_name, p.phone AS patient_phone,
            a.appointment_code
     FROM bills b
     INNER JOIN patients p ON b.patient_id = p.patient_id
     LEFT JOIN appointments a ON b.appointment_id = a.appointment_id
     ${whereClause}
     ORDER BY b.bill_date DESC, b.bill_id DESC`,
    params
  );
  return res.rows;
}

async function getBillById(billId) {
  const billRes = await query(
    `SELECT b.*,
            fn_calculate_outstanding_balance(b.bill_id) AS balance_due,
            p.patient_code, p.full_name AS patient_name, p.phone AS patient_phone, p.address AS patient_address,
            a.appointment_code, a.appointment_date,
            d.full_name AS doctor_name,
            COALESCE(u.full_name, 'System') AS generated_by_name
     FROM bills b
     INNER JOIN patients p ON b.patient_id = p.patient_id
     LEFT JOIN appointments a ON b.appointment_id = a.appointment_id
     LEFT JOIN doctors d ON a.doctor_id = d.doctor_id
     LEFT JOIN users u ON b.generated_by_user_id = u.user_id
     WHERE b.bill_id = $1`,
    [billId]
  );
  if (billRes.rowCount === 0) return null;

  const [itemsRes, paymentsRes] = await Promise.all([
    query('SELECT * FROM bill_items WHERE bill_id = $1 ORDER BY bill_item_id ASC', [billId]),
    query(
      `SELECT py.*, COALESCE(u.full_name, 'System') AS received_by_name
       FROM payments py
       LEFT JOIN users u ON py.received_by_user_id = u.user_id
       WHERE py.bill_id = $1
       ORDER BY py.payment_date DESC, py.payment_id DESC`,
      [billId]
    )
  ]);

  return {
    bill: billRes.rows[0],
    items: itemsRes.rows,
    payments: paymentsRes.rows
  };
}

async function createBill(data, firstItem, userContext) {
  return withTransaction(async (client) => {
    const billRes = await client.query(
      `INSERT INTO bills (patient_id, appointment_id, generated_by_user_id, bill_date, due_date, notes)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        data.patient_id,
        data.appointment_id || null,
        userContext ? userContext.user_id : null,
        data.bill_date,
        data.due_date,
        data.notes || null
      ]
    );
    const bill = billRes.rows[0];

    await client.query(
      `INSERT INTO bill_items (bill_id, item_type, description, quantity, unit_price)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        bill.bill_id,
        firstItem.item_type,
        firstItem.description,
        firstItem.quantity,
        firstItem.unit_price
      ]
    );

    const updatedRes = await client.query('SELECT * FROM bills WHERE bill_id = $1', [bill.bill_id]);
    return updatedRes.rows[0];
  }, userContext);
}

async function addBillItem(billId, item, userContext) {
  return withTransaction(async (client) => {
    const billRes = await client.query('SELECT status FROM bills WHERE bill_id = $1 FOR UPDATE', [billId]);
    if (billRes.rowCount === 0) throw new Error('Bill not found.');
    if (billRes.rows[0].status === 'Cancelled') {
      throw new Error('Cannot add items to a cancelled bill.');
    }

    const res = await client.query(
      `INSERT INTO bill_items (bill_id, item_type, description, quantity, unit_price)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [billId, item.item_type, item.description, item.quantity, item.unit_price]
    );
    return res.rows[0];
  }, userContext);
}

async function removeBillItem(billId, billItemId, userContext) {
  return withTransaction(async (client) => {
    const billRes = await client.query('SELECT status FROM bills WHERE bill_id = $1 FOR UPDATE', [billId]);
    if (billRes.rowCount === 0) throw new Error('Bill not found.');
    if (billRes.rows[0].status === 'Cancelled') {
      throw new Error('Cannot remove items from a cancelled bill.');
    }

    const countRes = await client.query('SELECT COUNT(*)::INT AS cnt FROM bill_items WHERE bill_id = $1', [billId]);
    if (countRes.rows[0].cnt <= 1) {
      throw new Error('A bill must retain at least one line item.');
    }
    const delRes = await client.query(
      'DELETE FROM bill_items WHERE bill_item_id = $1 AND bill_id = $2 RETURNING *',
      [billItemId, billId]
    );
    if (delRes.rowCount === 0) throw new Error('Bill item not found.');
    return delRes.rows[0];
  }, userContext);
}

async function recordPayment(billId, { amount, payment_method, notes }, userContext) {
  return withTransaction(async (client) => {
    const res = await client.query(
      'SELECT * FROM fn_record_bill_payment($1, $2, $3, $4, $5)',
      [
        billId,
        amount,
        payment_method,
        userContext ? userContext.user_id : null,
        notes || null
      ]
    );
    return res.rows[0];
  }, userContext);
}

async function cancelBill(billId, userContext) {
  return withTransaction(async (client) => {
    const billRes = await client.query('SELECT * FROM bills WHERE bill_id = $1 FOR UPDATE', [billId]);
    if (billRes.rowCount === 0) throw new Error('Bill not found.');
    if (billRes.rows[0].status === 'Cancelled') {
      throw new Error('This bill is already cancelled.');
    }
    if (Number(billRes.rows[0].paid_amount) > 0) {
      throw new Error('Cannot cancel a bill that already has recorded payments.');
    }
    const updRes = await client.query(
      "UPDATE bills SET status = 'Cancelled' WHERE bill_id = $1 RETURNING *",
      [billId]
    );
    return updRes.rows[0];
  }, userContext);
}

module.exports = {
  listBills,
  getBillById,
  createBill,
  addBillItem,
  removeBillItem,
  recordPayment,
  cancelBill
};
