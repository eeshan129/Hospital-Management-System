const { query } = require('../config/database');

async function listAuditLogs({ tableName = '', action = '', username = '', limit = 100 } = {}) {
  const conditions = [];
  const params = [];

  if (tableName) {
    params.push(tableName);
    conditions.push(`table_name = $${params.length}`);
  }
  if (action) {
    params.push(action);
    conditions.push(`action = $${params.length}`);
  }
  if (username) {
    params.push(`%${username.trim()}%`);
    conditions.push(`username ILIKE $${params.length}`);
  }

  params.push(limit);
  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const res = await query(
    `SELECT audit_id, user_id, username, action, table_name, record_id, details, created_at
     FROM audit_logs
     ${whereClause}
     ORDER BY created_at DESC, audit_id DESC
     LIMIT $${params.length}`,
    params
  );
  return res.rows;
}

module.exports = { listAuditLogs };
