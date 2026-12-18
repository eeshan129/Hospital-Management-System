const path = require('path');
if (!process.env.DATABASE_URL) {
  require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });
}
const { Pool } = require('pg');

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL environment variable is missing. Configure it in .env.');
}

function buildPoolConfig(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('DATABASE_URL is not a valid PostgreSQL connection URI.');
  }

  const host = (parsed.hostname || '').toLowerCase();
  const sslMode = (parsed.searchParams.get('sslmode') || '').toLowerCase();
  const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  const disableSsl =
    sslMode === 'disable' ||
    process.env.DATABASE_SSL === 'false' ||
    (isLocalHost && sslMode !== 'require' && sslMode !== 'verify-full' && sslMode !== 'verify-ca');

  if (disableSsl) {
    return {
      connectionString: rawUrl,
      ssl: false
    };
  }

  // Normalize sslmode=require to verify-full for pg v8+ / Neon PostgreSQL
  const connectionString = rawUrl.includes('uselibpqcompat=')
    ? rawUrl
    : rawUrl.replaceAll('sslmode=require', 'sslmode=verify-full');

  const rejectUnauthorized = process.env.DATABASE_SSL !== 'no-verify';

  return {
    connectionString,
    ssl: { rejectUnauthorized }
  };
}

const pool = new Pool({
  ...buildPoolConfig(process.env.DATABASE_URL),
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 15000
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

/**
 * Execute a parameterized SQL query using the pool.
 */
async function query(text, params = []) {
  return pool.query(text, params);
}

/**
 * Run a callback inside an explicit ACID transaction (BEGIN / COMMIT / ROLLBACK).
 * Sets transaction-local PostgreSQL audit context when userContext is provided.
 */
async function withTransaction(callback, userContext = null) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (userContext && userContext.user_id) {
      await client.query(
        "SELECT set_config('app.current_user_id', $1, true), set_config('app.current_username', $2, true)",
        [String(userContext.user_id), String(userContext.username || 'system')]
      );
    }
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
      console.error('Transaction rollback error:', rollbackErr.message);
    }
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Execute a single parameterized mutation with audit user context.
 */
async function queryWithUser(text, params = [], userContext = null) {
  return withTransaction((client) => client.query(text, params), userContext);
}

module.exports = {
  pool,
  query,
  withTransaction,
  queryWithUser
};
