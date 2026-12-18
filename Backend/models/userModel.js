const { query, withTransaction } = require('../config/database');

async function findByIdentifier(identifier) {
  const res = await query(
    `SELECT u.user_id, u.username, u.email, u.password_hash, u.full_name, u.is_active,
            u.last_login_at, r.role_id, r.role_name,
            d.doctor_id
     FROM users u
     INNER JOIN roles r ON u.role_id = r.role_id
     LEFT JOIN doctors d ON d.user_id = u.user_id
     WHERE LOWER(u.username) = LOWER($1) OR LOWER(u.email) = LOWER($1)
     LIMIT 1`,
    [identifier]
  );
  return res.rows[0] || null;
}

async function recordLoginSuccess(user, ipAddress) {
  return withTransaction(async (client) => {
    await client.query('UPDATE users SET last_login_at = NOW() WHERE user_id = $1', [user.user_id]);
    await client.query(
      `INSERT INTO audit_logs (user_id, username, action, table_name, record_id, details)
       VALUES ($1, $2, 'LOGIN', 'users', $3, $4)`,
      [
        user.user_id,
        user.username,
        String(user.user_id),
        `Successful login as ${user.role_name}${ipAddress ? ` from ${ipAddress}` : ''}`
      ]
    );
  });
}

async function recordLogout(user) {
  if (!user) return;
  await query(
    `INSERT INTO audit_logs (user_id, username, action, table_name, record_id, details)
     VALUES ($1, $2, 'LOGOUT', 'users', $3, $4)`,
    [user.user_id, user.username, String(user.user_id), 'User logged out']
  );
}

async function listAllUsers() {
  const res = await query(
    `SELECT u.user_id, u.username, u.email, u.full_name, u.is_active, u.last_login_at,
            u.created_at, r.role_id, r.role_name
     FROM users u
     INNER JOIN roles r ON u.role_id = r.role_id
     ORDER BY u.user_id ASC`
  );
  return res.rows;
}

async function listRoles() {
  const res = await query('SELECT role_id, role_name, description FROM roles ORDER BY role_id ASC');
  return res.rows;
}

async function createUser({ username, email, passwordHash, fullName, roleId }, userContext) {
  return withTransaction(async (client) => {
    const res = await client.query(
      `INSERT INTO users (username, email, password_hash, full_name, role_id, is_active)
       VALUES ($1, $2, $3, $4, $5, TRUE)
       RETURNING user_id, username, email, full_name`,
      [username, email, passwordHash, fullName, roleId]
    );
    await client.query(
      `INSERT INTO audit_logs (user_id, username, action, table_name, record_id, details)
       VALUES ($1, $2, 'CREATE_USER', 'users', $3, $4)`,
      [
        userContext ? userContext.user_id : null,
        userContext ? userContext.username : 'system',
        String(res.rows[0].user_id),
        `Created user account ${username}`
      ]
    );
    return res.rows[0];
  }, userContext);
}

async function toggleUserStatus(userId, isActive, userContext) {
  return withTransaction(async (client) => {
    const res = await client.query(
      'UPDATE users SET is_active = $1 WHERE user_id = $2 RETURNING user_id, username, is_active',
      [isActive, userId]
    );
    if (res.rowCount > 0) {
      await client.query(
        `INSERT INTO audit_logs (user_id, username, action, table_name, record_id, details)
         VALUES ($1, $2, 'UPDATE_USER_STATUS', 'users', $3, $4)`,
        [
          userContext ? userContext.user_id : null,
          userContext ? userContext.username : 'system',
          String(userId),
          `Set user ${res.rows[0].username} active=${isActive}`
        ]
      );
    }
    return res.rows[0] || null;
  }, userContext);
}

module.exports = {
  findByIdentifier,
  recordLoginSuccess,
  recordLogout,
  listAllUsers,
  listRoles,
  createUser,
  toggleUserStatus
};
