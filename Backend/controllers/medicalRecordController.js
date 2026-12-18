const medicalRecordModel = require('../models/medicalRecordModel');
const patientModel = require('../models/patientModel');
const doctorModel = require('../models/doctorModel');
const appointmentModel = require('../models/appointmentModel');
const { setFlash, getUserContext } = require('../middleware/auth');
const { cleanString, isNonEmpty, isPositiveInt, isValidDate, formatDate, getTodayLocalDate, normalizePgError } = require('../utils/validators');

function validateRecordBody(body, isUpdate = false) {
  const rawApptId = cleanString(body.appointment_id);
  const data = {
    patient_id: Number(body.patient_id),
    doctor_id: Number(body.doctor_id),
    appointment_id: rawApptId ? Number(rawApptId) : null,
    visit_date: cleanString(body.visit_date),
    symptoms: cleanString(body.symptoms),
    diagnosis: cleanString(body.diagnosis),
    treatment_notes: cleanString(body.treatment_notes),
    follow_up_date: cleanString(body.follow_up_date)
  };
  const errors = [];
  if (!isUpdate) {
    if (!isPositiveInt(data.patient_id)) errors.push('Please select a patient.');
    if (!isPositiveInt(data.doctor_id)) errors.push('Please select a doctor.');
    if (rawApptId && !isPositiveInt(data.appointment_id)) errors.push('Please select a valid linked appointment.');
  }
  if (!isValidDate(data.visit_date)) errors.push('Valid visit date is required.');
  if (!isNonEmpty(data.symptoms)) errors.push('Symptoms are required.');
  if (!isNonEmpty(data.diagnosis)) errors.push('Diagnosis is required.');
  if (!isNonEmpty(data.treatment_notes)) errors.push('Treatment notes are required.');
  if (data.follow_up_date && !isValidDate(data.follow_up_date)) errors.push('Follow-up date must be valid.');
  if (isValidDate(data.visit_date) && isValidDate(data.follow_up_date) && data.follow_up_date < data.visit_date) {
    errors.push('Follow-up date cannot be earlier than the visit date.');
  }
  return { data, errors };
}

async function index(req, res, next) {
  try {
    const filters = {
      search: cleanString(req.query.search),
      patientId: cleanString(req.query.patientId)
    };
    const records = await medicalRecordModel.listMedicalRecords(filters);
    return res.render('medical-records/index', {
      title: 'Medical Records - CityCare HMS',
      records,
      filters
    });
  } catch (err) {
    return next(err);
  }
}

async function showNewForm(req, res, next) {
  try {
    const [patients, doctors, appointments] = await Promise.all([
      patientModel.listPatients(),
      doctorModel.listDoctors(),
      appointmentModel.listAppointments()
    ]);
    return res.render('medical-records/form', {
      title: 'New Medical Record - CityCare HMS',
      record: null,
      patients,
      doctors,
      appointments,
      formData: {
        patient_id: req.query.patientId || '',
        doctor_id: (req.session.user && req.session.user.doctor_id) || '',
        appointment_id: req.query.appointmentId || '',
        visit_date: getTodayLocalDate()
      },
      errors: []
    });
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  const { data, errors } = validateRecordBody(req.body, false);
  try {
    if (errors.length > 0) {
      const [patients, doctors, appointments] = await Promise.all([
        patientModel.listPatients(),
        doctorModel.listDoctors(),
        appointmentModel.listAppointments()
      ]);
      return res.status(400).render('medical-records/form', {
        title: 'New Medical Record - CityCare HMS',
        record: null,
        patients,
        doctors,
        appointments,
        formData: data,
        errors
      });
    }
    const created = await medicalRecordModel.createMedicalRecord(data, getUserContext(req));
    setFlash(req, 'success', 'Medical record created successfully.');
    return res.redirect(`/medical-records/${created.record_id}`);
  } catch (err) {
    const [patients, doctors, appointments] = await Promise.all([
      patientModel.listPatients(),
      doctorModel.listDoctors(),
      appointmentModel.listAppointments()
    ]);
    return res.status(400).render('medical-records/form', {
      title: 'New Medical Record - CityCare HMS',
      record: null,
      patients,
      doctors,
      appointments,
      formData: data,
      errors: [normalizePgError(err)]
    });
  }
}

async function show(req, res, next) {
  try {
    const recordId = Number(req.params.id);
    const record = await medicalRecordModel.getMedicalRecordById(recordId);
    if (!record) {
      return res.status(404).render('errors/404', { title: 'Medical Record Not Found', requestedUrl: req.originalUrl });
    }
    return res.render('medical-records/show', {
      title: `Medical Record #${record.record_id} - CityCare HMS`,
      record
    });
  } catch (err) {
    return next(err);
  }
}

async function showEditForm(req, res, next) {
  try {
    const recordId = Number(req.params.id);
    const record = await medicalRecordModel.getMedicalRecordById(recordId);
    if (!record) {
      return res.status(404).render('errors/404', { title: 'Medical Record Not Found', requestedUrl: req.originalUrl });
    }
    return res.render('medical-records/form', {
      title: `Edit Medical Record #${record.record_id} - CityCare HMS`,
      record,
      patients: [],
      doctors: [],
      appointments: [],
      formData: {
        ...record,
        visit_date: formatDate(record.visit_date),
        follow_up_date: record.follow_up_date ? formatDate(record.follow_up_date) : ''
      },
      errors: []
    });
  } catch (err) {
    return next(err);
  }
}

async function update(req, res, next) {
  const recordId = Number(req.params.id);
  const { data, errors } = validateRecordBody(req.body, true);
  try {
    if (errors.length > 0) {
      const existing = await medicalRecordModel.getMedicalRecordById(recordId);
      return res.status(400).render('medical-records/form', {
        title: 'Edit Medical Record - CityCare HMS',
        record: existing,
        patients: [],
        doctors: [],
        appointments: [],
        formData: data,
        errors
      });
    }
    const updated = await medicalRecordModel.updateMedicalRecord(recordId, data, getUserContext(req));
    if (!updated) {
      return res.status(404).render('errors/404', { title: 'Medical Record Not Found', requestedUrl: req.originalUrl });
    }
    setFlash(req, 'success', 'Medical record updated successfully.');
    return res.redirect(`/medical-records/${recordId}`);
  } catch (err) {
    const existing = await medicalRecordModel.getMedicalRecordById(recordId);
    return res.status(400).render('medical-records/form', {
      title: 'Edit Medical Record - CityCare HMS',
      record: existing,
      patients: [],
      doctors: [],
      appointments: [],
      formData: data,
      errors: [normalizePgError(err)]
    });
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
