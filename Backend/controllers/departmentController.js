const departmentModel = require('../models/departmentModel');
const { setFlash, getUserContext } = require('../middleware/auth');
const { cleanString, isNonEmpty, normalizePgError } = require('../utils/validators');

function validateDepartmentBody(body) {
  const data = {
    department_code: cleanString(body.department_code).toUpperCase(),
    department_name: cleanString(body.department_name),
    floor_location: cleanString(body.floor_location),
    contact_extension: cleanString(body.contact_extension),
    description: cleanString(body.description),
    is_active: body.is_active === 'true' || body.is_active === 'on' || body.is_active === true
  };
  const errors = [];
  if (!isNonEmpty(data.department_code) || data.department_code.length > 20) {
    errors.push('Department code is required (max 20 characters).');
  }
  if (!isNonEmpty(data.department_name)) errors.push('Department name is required.');
  if (!isNonEmpty(data.floor_location)) errors.push('Floor / location is required.');
  return { data, errors };
}

async function index(req, res, next) {
  try {
    const departments = await departmentModel.listDepartments();
    return res.render('departments/index', {
      title: 'Departments - CityCare HMS',
      departments
    });
  } catch (err) {
    return next(err);
  }
}

function showNewForm(req, res) {
  return res.render('departments/form', {
    title: 'New Department - CityCare HMS',
    department: null,
    formData: { is_active: true },
    errors: []
  });
}

async function create(req, res, next) {
  const { data, errors } = validateDepartmentBody(req.body);
  if (errors.length > 0) {
    return res.status(400).render('departments/form', {
      title: 'New Department - CityCare HMS',
      department: null,
      formData: data,
      errors
    });
  }
  try {
    const created = await departmentModel.createDepartment(data, getUserContext(req));
    setFlash(req, 'success', `Department ${created.department_name} created successfully.`);
    return res.redirect(`/departments/${created.department_id}`);
  } catch (err) {
    if (err.code) {
      return res.status(400).render('departments/form', {
        title: 'New Department - CityCare HMS',
        department: null,
        formData: data,
        errors: [normalizePgError(err)]
      });
    }
    return next(err);
  }
}

async function show(req, res, next) {
  try {
    const departmentId = Number(req.params.id);
    const details = await departmentModel.getDepartmentById(departmentId);
    if (!details) {
      return res.status(404).render('errors/404', { title: 'Department Not Found', requestedUrl: req.originalUrl });
    }
    return res.render('departments/show', {
      title: `${details.department.department_name} - CityCare HMS`,
      ...details
    });
  } catch (err) {
    return next(err);
  }
}

async function showEditForm(req, res, next) {
  try {
    const departmentId = Number(req.params.id);
    const details = await departmentModel.getDepartmentById(departmentId);
    if (!details) {
      return res.status(404).render('errors/404', { title: 'Department Not Found', requestedUrl: req.originalUrl });
    }
    return res.render('departments/form', {
      title: `Edit ${details.department.department_name} - CityCare HMS`,
      department: details.department,
      formData: details.department,
      errors: []
    });
  } catch (err) {
    return next(err);
  }
}

async function update(req, res, next) {
  const departmentId = Number(req.params.id);
  const { data, errors } = validateDepartmentBody(req.body);
  if (errors.length > 0) {
    return res.status(400).render('departments/form', {
      title: 'Edit Department - CityCare HMS',
      department: { department_id: departmentId },
      formData: data,
      errors
    });
  }
  try {
    const updated = await departmentModel.updateDepartment(departmentId, data, getUserContext(req));
    if (!updated) {
      return res.status(404).render('errors/404', { title: 'Department Not Found', requestedUrl: req.originalUrl });
    }
    setFlash(req, 'success', `Department ${updated.department_name} updated.`);
    return res.redirect(`/departments/${departmentId}`);
  } catch (err) {
    if (err.code) {
      return res.status(400).render('departments/form', {
        title: 'Edit Department - CityCare HMS',
        department: { department_id: departmentId },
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
  show,
  showEditForm,
  update
};
