const { query, withTransaction, queryWithUser } = require('../config/database');

async function listMedicines({ search = '', stockFilter = '', category = '' } = {}) {
  const conditions = [];
  const params = [];

  if (search) {
    params.push(`%${search.trim()}%`);
    const idx = params.length;
    conditions.push(`(medicine_code ILIKE $${idx} OR medicine_name ILIKE $${idx} OR manufacturer ILIKE $${idx})`);
  }
  if (category) {
    params.push(category);
    conditions.push(`category = $${params.length}`);
  }
  if (stockFilter === 'low') {
    conditions.push("stock_status IN ('Low Stock', 'Out of Stock')");
  } else if (stockFilter === 'expiring') {
    conditions.push("expiry_status IN ('Expiring Soon', 'Expired')");
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const res = await query(
    `SELECT * FROM vw_pharmacy_stock_status
     ${whereClause}
     ORDER BY medicine_name ASC`,
    params
  );
  return res.rows;
}

async function listCategories() {
  const res = await query('SELECT DISTINCT category FROM medicines ORDER BY category ASC');
  return res.rows.map((r) => r.category);
}

async function getMedicineById(medicineId) {
  const medRes = await query('SELECT * FROM vw_pharmacy_stock_status WHERE medicine_id = $1', [medicineId]);
  if (medRes.rowCount === 0) return null;

  const txRes = await query(
    `SELECT it.*, COALESCE(u.username, 'system') AS performed_by, pr.prescription_code
     FROM inventory_transactions it
     LEFT JOIN users u ON it.performed_by_user_id = u.user_id
     LEFT JOIN prescriptions pr ON it.prescription_id = pr.prescription_id
     WHERE it.medicine_id = $1
     ORDER BY it.created_at DESC, it.transaction_id DESC
     LIMIT 30`,
    [medicineId]
  );

  return {
    medicine: medRes.rows[0],
    transactions: txRes.rows
  };
}

async function listRecentTransactions(limit = 40) {
  const res = await query(
    `SELECT it.*, m.medicine_code, m.medicine_name, m.unit,
            COALESCE(u.username, 'system') AS performed_by, pr.prescription_code
     FROM inventory_transactions it
     INNER JOIN medicines m ON it.medicine_id = m.medicine_id
     LEFT JOIN users u ON it.performed_by_user_id = u.user_id
     LEFT JOIN prescriptions pr ON it.prescription_id = pr.prescription_id
     ORDER BY it.created_at DESC, it.transaction_id DESC
     LIMIT $1`,
    [limit]
  );
  return res.rows;
}

async function createMedicine(data, userContext) {
  return withTransaction(async (client) => {
    const medRes = await client.query(
      `INSERT INTO medicines (
        medicine_name, category, manufacturer, unit, unit_price, stock_quantity, reorder_level, expiry_date
      ) VALUES ($1, $2, $3, $4, $5, 0, $6, $7)
      RETURNING *`,
      [
        data.medicine_name,
        data.category,
        data.manufacturer,
        data.unit,
        data.unit_price,
        data.reorder_level,
        data.expiry_date
      ]
    );
    const med = medRes.rows[0];

    if (data.initial_stock > 0) {
      await client.query(
        `INSERT INTO inventory_transactions (
          medicine_id, performed_by_user_id, transaction_type, quantity_change, reference_note
        ) VALUES ($1, $2, 'RESTOCK', $3, $4)`,
        [
          med.medicine_id,
          userContext ? userContext.user_id : null,
          data.initial_stock,
          'Initial stock upon medicine registration'
        ]
      );
    }
    return med;
  }, userContext);
}

async function updateMedicine(medicineId, data, userContext) {
  const res = await queryWithUser(
    `UPDATE medicines
     SET medicine_name = $1,
         category = $2,
         manufacturer = $3,
         unit = $4,
         unit_price = $5,
         reorder_level = $6,
         expiry_date = $7
     WHERE medicine_id = $8
     RETURNING *`,
    [
      data.medicine_name,
      data.category,
      data.manufacturer,
      data.unit,
      data.unit_price,
      data.reorder_level,
      data.expiry_date,
      medicineId
    ],
    userContext
  );
  return res.rows[0] || null;
}

async function recordStockMovement({ medicine_id, transaction_type, quantity_change, reference_note }, userContext) {
  return withTransaction(async (client) => {
    const res = await client.query(
      `INSERT INTO inventory_transactions (
        medicine_id, performed_by_user_id, transaction_type, quantity_change, reference_note
      ) VALUES ($1, $2, $3, $4, $5)
      RETURNING *`,
      [
        medicine_id,
        userContext ? userContext.user_id : null,
        transaction_type,
        quantity_change,
        reference_note
      ]
    );
    return res.rows[0];
  }, userContext);
}

module.exports = {
  listMedicines,
  listCategories,
  getMedicineById,
  listRecentTransactions,
  createMedicine,
  updateMedicine,
  recordStockMovement
};
