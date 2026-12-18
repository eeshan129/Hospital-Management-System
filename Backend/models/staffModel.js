const { query, queryWithUser } = require('../config/database');
const { isPositiveInt } = require('../utils/validators');

async function listStaff({ search = '', departmentId = '', status = '' } = {}) {
  const conditions = [];
  const params = [];

  if (search) {
    params.push(`%${search.trim()}%`);
    const idx = params.length;
    conditions.push(`(s.staff_code ILIKE $${idx} OR s.full_name ILIKE $${idx} OR s.job_title ILIKE $${idx})`);
  }
  if (departmentId && isPositiveInt(departmentId)) {
    params.push(Number(departmentId));
    conditions.push(`s.department_id = $${params.length}`);
  }
  if (status) {
    params.push(status);
    conditions.push(`s.status = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const res = await query(
    `SELECT s.*, COALESCE(dept.department_name, 'Unassigned') AS department_name
     FROM staff s
     LEFT JOIN departments dept ON s.department_id = dept.department_id
     ${whereClause}
     ORDER BY s.staff_id ASC`,
    params
  );
  return res.rows;
}

async function getStaffById(staffId) {
  const res = await query('SELECT * FROM staff WHERE staff_id = $1', [staffId]);
  return res.rows[0] || null;
}

async function generateNextStaffCode() {
  const res = await query("SELECT nextval('staff_code_seq') AS next_num");
  return `STF-${String(res.rows[0].next_num).padStart(3, '0')}`;
}

async function createStaff(data, userContext) {
  const staffCode = data.staff_code || (await generateNextStaffCode());
  const res = await queryWithUser(
    `INSERT INTO staff (
      staff_code, department_id, full_name, job_title, employment_type,
      phone, email, hire_date, salary, status
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    RETURNING *`,
    [
      staffCode,
      data.department_id || null,
      data.full_name,
      data.job_title,
      data.employment_type,
      data.phone,
      data.email,
      data.hire_date,
      data.salary,
      data.status
    ],
    userContext
  );
  return res.rows[0];
}

async function updateStaff(staffId, data, userContext) {
  const res = await queryWithUser(
    `UPDATE staff
     SET department_id = $1,
         full_name = $2,
         job_title = $3,
         employment_type = $4,
         phone = $5,
         email = $6,
         hire_date = $7,
         salary = $8,
         status = $9
     WHERE staff_id = $10
     RETURNING *`,
    [
      data.department_id || null,
      data.full_name,
      data.job_title,
      data.employment_type,
      data.phone,
      data.email,
      data.hire_date,
      data.salary,
      data.status,
      staffId
    ],
    userContext
  );
  return res.rows[0] || null;
}

module.exports = {
  listStaff,
  getStaffById,
  createStaff,
  updateStaff
};
