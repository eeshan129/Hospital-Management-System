const { query, queryWithUser } = require('../config/database');

async function listDepartments() {
  const res = await query(
    `SELECT vs.*, d.contact_extension, d.description
     FROM vw_department_statistics vs
     INNER JOIN departments d ON vs.department_id = d.department_id
     ORDER BY vs.department_name ASC`
  );
  return res.rows;
}

async function listActiveDepartments() {
  const res = await query(
    'SELECT department_id, department_code, department_name FROM departments WHERE is_active = TRUE ORDER BY department_name ASC'
  );
  return res.rows;
}

async function getDepartmentById(departmentId) {
  const deptRes = await query('SELECT * FROM departments WHERE department_id = $1', [departmentId]);
  if (deptRes.rowCount === 0) return null;

  const [doctorsRes, staffRes] = await Promise.all([
    query('SELECT * FROM doctors WHERE department_id = $1 ORDER BY full_name ASC', [departmentId]),
    query('SELECT * FROM staff WHERE department_id = $1 ORDER BY full_name ASC', [departmentId])
  ]);

  return {
    department: deptRes.rows[0],
    doctors: doctorsRes.rows,
    staff: staffRes.rows
  };
}

async function createDepartment(data, userContext) {
  const res = await queryWithUser(
    `INSERT INTO departments (department_code, department_name, floor_location, contact_extension, description, is_active)
     VALUES (UPPER($1), $2, $3, $4, $5, $6)
     RETURNING *`,
    [
      data.department_code,
      data.department_name,
      data.floor_location,
      data.contact_extension || null,
      data.description || null,
      data.is_active !== false
    ],
    userContext
  );
  return res.rows[0];
}

async function updateDepartment(departmentId, data, userContext) {
  const res = await queryWithUser(
    `UPDATE departments
     SET department_code = UPPER($1),
         department_name = $2,
         floor_location = $3,
         contact_extension = $4,
         description = $5,
         is_active = $6
     WHERE department_id = $7
     RETURNING *`,
    [
      data.department_code,
      data.department_name,
      data.floor_location,
      data.contact_extension || null,
      data.description || null,
      data.is_active,
      departmentId
    ],
    userContext
  );
  return res.rows[0] || null;
}

module.exports = {
  listDepartments,
  listActiveDepartments,
  getDepartmentById,
  createDepartment,
  updateDepartment
};
