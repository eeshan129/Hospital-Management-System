const doctorModel = require('../models/doctorModel');
const departmentModel = require('../models/departmentModel');
const { setFlash, getUserContext } = require('../middleware/auth');
const {
  cleanString,
  isNonEmpty,
  isPositiveInt,
  isNonNegativeNumber,
  isValidTime,
  isValidEmail,
  normalizePgError
} = require('../utils/validators');

function validateDoctorBody(body) {
  const data = {
    department_id: Number(body.department_id),
    full_name: cleanString(body.full_name),
    specialization: cleanString(body.specialization),
    qualification: cleanString(body.qualification),
    license_number: cleanString(body.license_number),
    phone: cleanString(body.phone),
    email: cleanString(body.email),
    consultation_fee: Number(body.consultation_fee),
    available_days: cleanString(body.available_days),
    shift_start: cleanString(body.shift_start),
    shift_end: cleanString(body.shift_end),
    is_available: body.is_available === 'true' || body.is_available === 'on' || body.is_available === true
  };

  const errors = [];
  if (!isPositiveInt(data.department_id)) errors.push('Please select a valid department.');
  if (!isNonEmpty(data.full_name)) errors.push('Doctor full name is required.');
  if (!isNonEmpty(data.specialization)) errors.push('Specialization is required.');
  if (!isNonEmpty(data.qualification)) errors.push('Qualification is required.');
  if (!isNonEmpty(data.license_number)) errors.push('Medical license number is required.');
  if (!isNonEmpty(data.phone)) errors.push('Phone number is required.');
  if (!isValidEmail(data.email)) errors.push('Valid email address is required.');
  if (!isNonNegativeNumber(data.consultation_fee)) errors.push('Consultation fee must be 0 or greater.');
  if (!isNonEmpty(data.available_days)) errors.push('Available days are required.');
  if (!isValidTime(data.shift_start)) errors.push('Valid shift start time is required.');
  if (!isValidTime(data.shift_end)) errors.push('Valid shift end time is required.');
  if (isValidTime(data.shift_start) && isValidTime(data.shift_end) && data.shift_end <= data.shift_start) {
    errors.push('Shift end time must be later than shift start time.');
  }
  return { data, errors };
}

async function index(req, res, next) {
  try {
    const filters = {
      search: cleanString(req.query.search),
      departmentId: cleanString(req.query.departmentId),
      availableOnly: cleanString(req.query.availableOnly)
    };
    const [doctors, departments] = await Promise.all([
      doctorModel.listDoctors(filters),
      departmentModel.listActiveDepartments()
    ]);
    return res.render('doctors/index', {
      title: 'Doctors - CityCare HMS',
      doctors,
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
    return res.render('doctors/form', {
      title: 'Add Doctor - CityCare HMS',
      doctor: null,
      departments,
      formData: { available_days: 'Mon-Fri', shift_start: '09:00', shift_end: '17:00', consultation_fee: 1500, is_available: true },
      errors: []
    });
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  const { data, errors } = validateDoctorBody(req.body);
  try {
    const departments = await departmentModel.listActiveDepartments();
    if (errors.length > 0) {
      return res.status(400).render('doctors/form', {
        title: 'Add Doctor - CityCare HMS',
        doctor: null,
        departments,
        formData: data,
        errors
      });
    }
    const created = await doctorModel.createDoctor(data, getUserContext(req));
    setFlash(req, 'success', `${created.full_name} (${created.doctor_code}) added successfully.`);
    return res.redirect(`/doctors/${created.doctor_id}`);
  } catch (err) {
    if (err.code) {
      const departments = await departmentModel.listActiveDepartments();
      return res.status(400).render('doctors/form', {
        title: 'Add Doctor - CityCare HMS',
        doctor: null,
        departments,
        formData: data,
        errors: [normalizePgError(err)]
      });
    }
    return next(err);
  }
}

async function show(req, res, next) {
  try {
    const doctorId = Number(req.params.id);
    const details = await doctorModel.getDoctorById(doctorId);
    if (!details) {
      return res.status(404).render('errors/404', { title: 'Doctor Not Found', requestedUrl: req.originalUrl });
    }
    return res.render('doctors/show', {
      title: `${details.doctor.full_name} - CityCare HMS`,
      ...details
    });
  } catch (err) {
    return next(err);
  }
}

async function showEditForm(req, res, next) {
  try {
    const doctorId = Number(req.params.id);
    const [details, departments] = await Promise.all([
      doctorModel.getDoctorById(doctorId),
      departmentModel.listActiveDepartments()
    ]);
    if (!details) {
      return res.status(404).render('errors/404', { title: 'Doctor Not Found', requestedUrl: req.originalUrl });
    }
    return res.render('doctors/form', {
      title: `Edit ${details.doctor.full_name} - CityCare HMS`,
      doctor: details.doctor,
      departments,
      formData: {
        ...details.doctor,
        shift_start: details.doctor.shift_start.slice(0, 5),
        shift_end: details.doctor.shift_end.slice(0, 5)
      },
      errors: []
    });
  } catch (err) {
    return next(err);
  }
}

async function update(req, res, next) {
  const doctorId = Number(req.params.id);
  const { data, errors } = validateDoctorBody(req.body);
  try {
    const departments = await departmentModel.listActiveDepartments();
    if (errors.length > 0) {
      return res.status(400).render('doctors/form', {
        title: 'Edit Doctor - CityCare HMS',
        doctor: { doctor_id: doctorId },
        departments,
        formData: data,
        errors
      });
    }
    const updated = await doctorModel.updateDoctor(doctorId, data, getUserContext(req));
    if (!updated) {
      return res.status(404).render('errors/404', { title: 'Doctor Not Found', requestedUrl: req.originalUrl });
    }
    setFlash(req, 'success', `${updated.full_name} updated successfully.`);
    return res.redirect(`/doctors/${doctorId}`);
  } catch (err) {
    if (err.code) {
      const departments = await departmentModel.listActiveDepartments();
      return res.status(400).render('doctors/form', {
        title: 'Edit Doctor - CityCare HMS',
        doctor: { doctor_id: doctorId },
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
  show,
  showEditForm,
  update
};
