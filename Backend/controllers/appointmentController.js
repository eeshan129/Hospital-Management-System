const appointmentModel = require('../models/appointmentModel');
const patientModel = require('../models/patientModel');
const doctorModel = require('../models/doctorModel');
const { setFlash, getUserContext } = require('../middleware/auth');
const { cleanString, isNonEmpty, isPositiveInt, isValidDate, isValidTime, getTodayLocalDate, normalizePgError } = require('../utils/validators');

const VALID_STATUSES = ['Scheduled', 'Confirmed', 'Completed', 'Cancelled', 'No-Show'];

async function index(req, res, next) {
  try {
    const filters = {
      search: cleanString(req.query.search),
      status: cleanString(req.query.status),
      date: cleanString(req.query.date),
      doctorId: cleanString(req.query.doctorId)
    };
    const [appointments, doctors] = await Promise.all([
      appointmentModel.listAppointments(filters),
      doctorModel.listDoctors()
    ]);
    return res.render('appointments/index', {
      title: 'Appointments - CityCare HMS',
      appointments,
      doctors,
      filters,
      statuses: VALID_STATUSES
    });
  } catch (err) {
    return next(err);
  }
}

async function showNewForm(req, res, next) {
  try {
    const [patients, doctors] = await Promise.all([
      patientModel.listPatients(),
      doctorModel.listDoctors({ availableOnly: '1' })
    ]);
    return res.render('appointments/form', {
      title: 'Book Appointment - CityCare HMS',
      patients,
      doctors,
      formData: {
        patient_id: req.query.patientId || '',
        doctor_id: req.query.doctorId || '',
        appointment_date: getTodayLocalDate(),
        appointment_time: '10:00'
      },
      errors: []
    });
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  const data = {
    patient_id: Number(req.body.patient_id),
    doctor_id: Number(req.body.doctor_id),
    appointment_date: cleanString(req.body.appointment_date),
    appointment_time: cleanString(req.body.appointment_time),
    reason: cleanString(req.body.reason),
    notes: cleanString(req.body.notes)
  };
  const errors = [];
  if (!isPositiveInt(data.patient_id)) errors.push('Please select a patient.');
  if (!isPositiveInt(data.doctor_id)) errors.push('Please select a doctor.');
  if (!isValidDate(data.appointment_date)) errors.push('Valid appointment date is required.');
  if (!isValidTime(data.appointment_time)) errors.push('Valid appointment time is required.');
  if (!isNonEmpty(data.reason)) errors.push('Reason for visit is required.');

  try {
    if (errors.length > 0) {
      const [patients, doctors] = await Promise.all([
        patientModel.listPatients(),
        doctorModel.listDoctors({ availableOnly: '1' })
      ]);
      return res.status(400).render('appointments/form', {
        title: 'Book Appointment - CityCare HMS',
        patients,
        doctors,
        formData: data,
        errors
      });
    }

    const created = await appointmentModel.bookAppointment(data, getUserContext(req));
    setFlash(req, 'success', `Appointment ${created.appointment_code} booked successfully.`);
    return res.redirect(`/appointments/${created.appointment_id}`);
  } catch (err) {
    const [patients, doctors] = await Promise.all([
      patientModel.listPatients(),
      doctorModel.listDoctors({ availableOnly: '1' })
    ]);
    return res.status(400).render('appointments/form', {
      title: 'Book Appointment - CityCare HMS',
      patients,
      doctors,
      formData: data,
      errors: [normalizePgError(err)]
    });
  }
}

async function show(req, res, next) {
  try {
    const appointmentId = Number(req.params.id);
    const appointment = await appointmentModel.getAppointmentById(appointmentId);
    if (!appointment) {
      return res.status(404).render('errors/404', { title: 'Appointment Not Found', requestedUrl: req.originalUrl });
    }
    return res.render('appointments/show', {
      title: `${appointment.appointment_code} - Appointment Details`,
      appointment,
      statuses: VALID_STATUSES
    });
  } catch (err) {
    return next(err);
  }
}

async function reschedule(req, res, next) {
  const appointmentId = Number(req.params.id);
  const appointment_date = cleanString(req.body.appointment_date);
  const appointment_time = cleanString(req.body.appointment_time);
  const notes = cleanString(req.body.notes);

  if (!isValidDate(appointment_date) || !isValidTime(appointment_time)) {
    setFlash(req, 'danger', 'Please provide a valid date and time for rescheduling.');
    return res.redirect(`/appointments/${appointmentId}`);
  }

  try {
    await appointmentModel.rescheduleAppointment(
      appointmentId,
      { appointment_date, appointment_time, notes },
      getUserContext(req)
    );
    setFlash(req, 'success', 'Appointment rescheduled successfully.');
    return res.redirect(`/appointments/${appointmentId}`);
  } catch (err) {
    setFlash(req, 'danger', normalizePgError(err));
    return res.redirect(`/appointments/${appointmentId}`);
  }
}

async function updateStatus(req, res, next) {
  const appointmentId = Number(req.params.id);
  const status = cleanString(req.body.status);
  const notes = cleanString(req.body.notes);

  if (!VALID_STATUSES.includes(status)) {
    setFlash(req, 'danger', 'Invalid appointment status selected.');
    return res.redirect(`/appointments/${appointmentId}`);
  }

  try {
    await appointmentModel.updateAppointmentStatus(appointmentId, status, notes, getUserContext(req));
    setFlash(req, 'success', `Appointment status updated to ${status}.`);
    return res.redirect(`/appointments/${appointmentId}`);
  } catch (err) {
    setFlash(req, 'danger', normalizePgError(err));
    return res.redirect(`/appointments/${appointmentId}`);
  }
}

module.exports = {
  index,
  showNewForm,
  create,
  show,
  reschedule,
  updateStatus
};
