const staffModel = require('../models/staffModel');
const departmentModel = require('../models/departmentModel');
const { setFlash, getUserContext } = require('../middleware/auth');
const {
  cleanString,
  isNonEmpty,
  isPositiveInt,
  isNonNegativeNumber,
  isValidDate,
  isValidEmail,
  formatDate,
  getTodayLocalDate,
  normalizePgError
} = require('../utils/validators');

const VALID_EMPLOYMENT_TYPES = ['Full-Time', 'Part-Time', 'Contract'];
const VALID_STATUSES = ['Active', 'On Leave', 'Inactive'];

function validateStaffBody(body) {
  const rawDeptId = cleanString(body.department_id);
  const data = {
    department_id: rawDeptId ? Number(rawDeptId) : null,
    full_name: cleanString(body.full_name),
    job_title: cleanString(body.job_title),
    employment_type: cleanString(body.employment_type),
    phone: cleanString(body.phone),
    email: cleanString(body.email),
    hire_date: cleanString(body.hire_date),
    salary: Number(body.salary),
    status: cleanString(body.status)
  };
  const errors = [];
  if (rawDeptId && !isPositiveInt(data.department_id)) errors.push('Please select a valid department.');
  if (!isNonEmpty(data.full_name)) errors.push('Staff full name is required.');
  if (!isNonEmpty(data.job_title)) errors.push('Job title / role is required.');
  if (!VALID_EMPLOYMENT_TYPES.includes(data.employment_type)) errors.push('Select a valid employment type.');
  if (!isNonEmpty(data.phone)) errors.push('Phone number is required.');
  if (!isValidEmail(data.email)) errors.push('Valid email address is required.');
  if (!isValidDate(data.hire_date)) errors.push('Valid hire date is required.');
  if (!isNonNegativeNumber(data.salary)) errors.push('Salary must be 0 or greater.');
  if (!VALID_STATUSES.includes(data.status)) errors.push('Select a valid status.');
  return { data, errors };
}

async function index(req, res, next) {
  try {
    const filters = {
      search: cleanString(req.query.search),
      departmentId: cleanString(req.query.departmentId),
      status: cleanString(req.query.status)
    };
    const [staffList, departments] = await Promise.all([
      staffModel.listStaff(filters),
      departmentModel.listActiveDepartments()
    ]);
    return res.render('staff/index', {
      title: 'Staff Management - CityCare HMS',
      staffList,
      departments,
      filters
    });
  } catch (err) {
    return next(err);
  }
}

async function showNewForm(req, res, next) {
  try {
    const departments = await departmentModel.listActiveDepartments();
    return res.render('staff/form', {
      title: 'Add Staff Member - CityCare HMS',
      staffMember: null,
      departments,
      formData: {
        employment_type: 'Full-Time',
        status: 'Active',
        hire_date: getTodayLocalDate(),
        salary: 45000
      },
      errors: []
    });
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  const { data, errors } = validateStaffBody(req.body);
  try {
    const departments = await departmentModel.listActiveDepartments();
    if (errors.length > 0) {
      return res.status(400).render('staff/form', {
        title: 'Add Staff Member - CityCare HMS',
        staffMember: null,
        departments,
        formData: data,
        errors
      });
    }
    const created = await staffModel.createStaff(data, getUserContext(req));
    setFlash(req, 'success', `Staff member ${created.full_name} (${created.staff_code}) added.`);
    return res.redirect('/staff');
  } catch (err) {
    if (err.code) {
      const departments = await departmentModel.listActiveDepartments();
      return res.status(400).render('staff/form', {
        title: 'Add Staff Member - CityCare HMS',
        staffMember: null,
        departments,
        formData: data,
        errors: [normalizePgError(err)]
      });
    }
    return next(err);
  }
}

async function showEditForm(req, res, next) {
  try {
    const staffId = Number(req.params.id);
    const [staffMember, departments] = await Promise.all([
      staffModel.getStaffById(staffId),
      departmentModel.listActiveDepartments()
    ]);
    if (!staffMember) {
      return res.status(404).render('errors/404', { title: 'Staff Not Found', requestedUrl: req.originalUrl });
    }
    return res.render('staff/form', {
      title: `Edit ${staffMember.full_name} - CityCare HMS`,
      staffMember,
      departments,
      formData: {
        ...staffMember,
        hire_date: formatDate(staffMember.hire_date)
      },
      errors: []
    });
  } catch (err) {
    return next(err);
  }
}

async function update(req, res, next) {
  const staffId = Number(req.params.id);
  const { data, errors } = validateStaffBody(req.body);
  try {
    const departments = await departmentModel.listActiveDepartments();
    if (errors.length > 0) {
      return res.status(400).render('staff/form', {
        title: 'Edit Staff Member - CityCare HMS',
        staffMember: { staff_id: staffId },
        departments,
        formData: data,
        errors
      });
    }
    const updated = await staffModel.updateStaff(staffId, data, getUserContext(req));
    if (!updated) {
      return res.status(404).render('errors/404', { title: 'Staff Not Found', requestedUrl: req.originalUrl });
    }
    setFlash(req, 'success', `Staff member ${updated.full_name} updated.`);
    return res.redirect('/staff');
  } catch (err) {
    if (err.code) {
      const departments = await departmentModel.listActiveDepartments();
      return res.status(400).render('staff/form', {
        title: 'Edit Staff Member - CityCare HMS',
        staffMember: { staff_id: staffId },
        departments,
        formData: data,
        errors: [normalizePgError(err)]
      });
    }
    return next(err);
  }
}

module.exports = {
  index,
  showNewForm,
  create,
  showEditForm,
  update
};
