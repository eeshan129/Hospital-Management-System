const patientModel = require('../models/patientModel');
const { setFlash, getUserContext } = require('../middleware/auth');
const { cleanString, isNonEmpty, isValidDate, isValidEmail, formatDate, normalizePgError } = require('../utils/validators');

const VALID_GENDERS = ['Male', 'Female', 'Other'];
const VALID_BLOOD_GROUPS = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

function validatePatientBody(body) {
  const data = {
    full_name: cleanString(body.full_name),
    date_of_birth: cleanString(body.date_of_birth),
    gender: cleanString(body.gender),
    blood_group: cleanString(body.blood_group),
    phone: cleanString(body.phone),
    email: cleanString(body.email),
    address: cleanString(body.address),
    emergency_contact_name: cleanString(body.emergency_contact_name),
    emergency_contact_phone: cleanString(body.emergency_contact_phone),
    allergies: cleanString(body.allergies)
  };

  const errors = [];
  if (!isNonEmpty(data.full_name)) errors.push('Patient full name is required.');
  if (!isValidDate(data.date_of_birth)) errors.push('Valid date of birth (YYYY-MM-DD) is required.');
  else if (new Date(`${data.date_of_birth}T00:00:00Z`) > new Date()) {
    errors.push('Date of birth cannot be in the future.');
  }
  if (!VALID_GENDERS.includes(data.gender)) errors.push('Please select a valid gender.');
  if (!VALID_BLOOD_GROUPS.includes(data.blood_group)) errors.push('Please select a valid blood group.');
  if (!isNonEmpty(data.phone)) errors.push('Phone number is required.');
  if (data.email && !isValidEmail(data.email)) errors.push('Please provide a valid email address.');
  if (!isNonEmpty(data.address)) errors.push('Address is required.');

  return { data, errors };
}

async function index(req, res, next) {
  try {
    const filters = {
      search: cleanString(req.query.search),
      gender: cleanString(req.query.gender),
      bloodGroup: cleanString(req.query.bloodGroup)
    };
    const patients = await patientModel.listPatients(filters);
    return res.render('patients/index', {
      title: 'Patients - CityCare HMS',
      patients,
      filters
    });
  } catch (err) {
    return next(err);
  }
}

function showNewForm(req, res) {
  return res.render('patients/form', {
    title: 'Register Patient - CityCare HMS',
    patient: null,
    formData: {},
    errors: []
  });
}

async function create(req, res, next) {
  const { data, errors } = validatePatientBody(req.body);
  if (errors.length > 0) {
    return res.status(400).render('patients/form', {
      title: 'Register Patient - CityCare HMS',
      patient: null,
      formData: data,
      errors
    });
  }
  try {
    const created = await patientModel.createPatient(data, getUserContext(req));
    setFlash(req, 'success', `Patient ${created.full_name} (${created.patient_code}) registered successfully.`);
    return res.redirect(`/patients/${created.patient_id}`);
  } catch (err) {
    if (err.code) {
      return res.status(400).render('patients/form', {
        title: 'Register Patient - CityCare HMS',
        patient: null,
        formData: data,
        errors: [normalizePgError(err)]
      });
    }
    return next(err);
  }
}

async function show(req, res, next) {
  try {
    const patientId = Number(req.params.id);
    if (!Number.isInteger(patientId) || patientId <= 0) {
      return res.status(404).render('errors/404', { title: 'Patient Not Found', requestedUrl: req.originalUrl });
    }
    const details = await patientModel.getPatientById(patientId);
    if (!details) {
      return res.status(404).render('errors/404', { title: 'Patient Not Found', requestedUrl: req.originalUrl });
    }
    return res.render('patients/show', {
      title: `${details.patient.full_name} - Patient Record`,
      ...details
    });
  } catch (err) {
    return next(err);
  }
}

async function showEditForm(req, res, next) {
  try {
    const patientId = Number(req.params.id);
    const details = await patientModel.getPatientById(patientId);
    if (!details) {
      return res.status(404).render('errors/404', { title: 'Patient Not Found', requestedUrl: req.originalUrl });
    }
    return res.render('patients/form', {
      title: `Edit ${details.patient.full_name} - CityCare HMS`,
      patient: details.patient,
      formData: {
        ...details.patient,
        date_of_birth: formatDate(details.patient.date_of_birth)
      },
      errors: []
    });
  } catch (err) {
    return next(err);
  }
}

async function update(req, res, next) {
  const patientId = Number(req.params.id);
  const { data, errors } = validatePatientBody(req.body);
  if (errors.length > 0) {
    return res.status(400).render('patients/form', {
      title: 'Edit Patient - CityCare HMS',
      patient: { patient_id: patientId },
      formData: data,
      errors
    });
  }
  try {
    const updated = await patientModel.updatePatient(patientId, data, getUserContext(req));
    if (!updated) {
      return res.status(404).render('errors/404', { title: 'Patient Not Found', requestedUrl: req.originalUrl });
    }
    setFlash(req, 'success', `Patient ${updated.full_name} updated successfully.`);
    return res.redirect(`/patients/${patientId}`);
  } catch (err) {
    if (err.code) {
      return res.status(400).render('patients/form', {
        title: 'Edit Patient - CityCare HMS',
        patient: { patient_id: patientId },
        formData: data,
        errors: [normalizePgError(err)]
      });
    }
    return next(err);
  }
}

async function destroy(req, res, next) {
  try {
    const patientId = Number(req.params.id);
    const deleted = await patientModel.deletePatient(patientId, getUserContext(req));
    if (!deleted) {
      setFlash(req, 'warning', 'Patient record not found.');
      return res.redirect('/patients');
    }
    setFlash(req, 'success', `Patient ${deleted.full_name} (${deleted.patient_code}) deleted.`);
    return res.redirect('/patients');
  } catch (err) {
    setFlash(req, 'danger', normalizePgError(err));
    return res.redirect(`/patients/${req.params.id}`);
  }
}

module.exports = {
  index,
  showNewForm,
  create,
  show,
  showEditForm,
  update,
  destroy
};
