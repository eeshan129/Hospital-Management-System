/**
 * Database Initialization Script
 * Reads Part 1 (Executable Initialization) from Database.sql and applies it
 * idempotently to Neon PostgreSQL without executing Part 2 demonstration queries.
 */
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });
const { pool } = require('../config/database');

const INIT_END_MARKER = '-- ====== END OF EXECUTABLE INITIALIZATION ======';

async function runInit() {
  const sqlPath = path.join(__dirname, '..', '..', 'Database.sql');
  const client = await pool.connect();

  try {
    const fullSql = fs.readFileSync(sqlPath, 'utf8');
    const markerIndex = fullSql.indexOf(INIT_END_MARKER);
    const executableSql = markerIndex !== -1 ? fullSql.slice(0, markerIndex) : fullSql;

    console.log('Executing Part 1 of Database.sql against PostgreSQL...');
    await client.query(executableSql);
    console.log('Database initialization completed.');

    const summary = await client.query(`
      SELECT
        (SELECT COUNT(*) FROM roles) AS roles,
        (SELECT COUNT(*) FROM departments) AS departments,
        (SELECT COUNT(*) FROM doctors) AS doctors,
        (SELECT COUNT(*) FROM staff) AS staff,
        (SELECT COUNT(*) FROM patients) AS patients,
        (SELECT COUNT(*) FROM appointments) AS appointments,
        (SELECT COUNT(*) FROM medicines) AS medicines,
        (SELECT COUNT(*) FROM bills) AS bills
    `);
    console.log('Current PostgreSQL table counts:', summary.rows[0]);
  } catch (err) {
    console.error('Database initialization failed:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

runInit();
