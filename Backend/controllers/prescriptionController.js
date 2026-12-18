const prescriptionModel = require('../models/prescriptionModel');
const patientModel = require('../models/patientModel');
const doctorModel = require('../models/doctorModel');
const medicalRecordModel = require('../models/medicalRecordModel');
const pharmacyModel = require('../models/pharmacyModel');
const { setFlash, getUserContext } = require('../middleware/auth');
const { cleanString, isNonEmpty, isPositiveInt, isValidDate, getTodayLocalDate, normalizePgError } = require('../utils/validators');

async function index(req, res, next) {
  try {
    const filters = {
      search: cleanString(req.query.search),
      status: cleanString(req.query.status)
    };
    const prescriptions = await prescriptionModel.listPrescriptions(filters);
    return res.render('prescriptions/index', {
      title: 'Prescriptions - CityCare HMS',
      prescriptions,
      filters
    });
  } catch (err) {
    return next(err);
  }
}

async function showNewForm(req, res, next) {
  try {
    const [patients, doctors, medicalRecords, medicines] = await Promise.all([
      patientModel.listPatients(),
      doctorModel.listDoctors(),
      medicalRecordModel.listMedicalRecords(),
      pharmacyModel.listMedicines()
    ]);
    return res.render('prescriptions/form', {
      title: 'New Prescription - CityCare HMS',
      patients,
      doctors,
      medicalRecords,
      medicines,
      formData: {
        patient_id: req.query.patientId || '',
        doctor_id: (req.session.user && req.session.user.doctor_id) || '',
        medical_record_id: req.query.recordId || '',
        prescribed_date: getTodayLocalDate(),
        duration_days: 5,
        quantity: 10
      },
      errors: []
    });
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  const rawRecordId = cleanString(req.body.medical_record_id);
  const header = {
    patient_id: Number(req.body.patient_id),
    doctor_id: Number(req.body.doctor_id),
    medical_record_id: rawRecordId ? Number(rawRecordId) : null,
    prescribed_date: cleanString(req.body.prescribed_date),
    notes: cleanString(req.body.notes)
  };
  const firstItem = {
    medicine_id: Number(req.body.medicine_id),
    dosage: cleanString(req.body.dosage),
    frequency: cleanString(req.body.frequency),
    duration_days: Number(req.body.duration_days),
    quantity: Number(req.body.quantity),
    instructions: cleanString(req.body.instructions)
  };

  const errors = [];
  if (!isPositiveInt(header.patient_id)) errors.push('Please select a patient.');
  if (!isPositiveInt(header.doctor_id)) errors.push('Please select a prescribing doctor.');
  if (rawRecordId && !isPositiveInt(header.medical_record_id)) errors.push('Please select a valid medical record.');
  if (!isValidDate(header.prescribed_date)) errors.push('Valid prescription date is required.');
  if (!isPositiveInt(firstItem.medicine_id)) errors.push('Please select a medicine.');
  if (!isNonEmpty(firstItem.dosage)) errors.push('Dosage is required (e.g., 500mg).');
  if (!isNonEmpty(firstItem.frequency)) errors.push('Frequency is required (e.g., Twice daily).');
  if (!isPositiveInt(firstItem.duration_days)) errors.push('Duration (days) must be a positive integer.');
  if (!isPositiveInt(firstItem.quantity)) errors.push('Quantity must be a positive integer.');

  try {
    if (errors.length > 0) {
      const [patients, doctors, medicalRecords, medicines] = await Promise.all([
        patientModel.listPatients(),
        doctorModel.listDoctors(),
        medicalRecordModel.listMedicalRecords(),
        pharmacyModel.listMedicines()
      ]);
      return res.status(400).render('prescriptions/form', {
        title: 'New Prescription - CityCare HMS',
        patients,
        doctors,
        medicalRecords,
        medicines,
        formData: { ...header, ...firstItem },
        errors
      });
    }

    const created = await prescriptionModel.createPrescription(header, [firstItem], getUserContext(req));
    setFlash(req, 'success', `Prescription ${created.prescription_code} created. You can add more medicines below.`);
    return res.redirect(`/prescriptions/${created.prescription_id}`);
  } catch (err) {
    const [patients, doctors, medicalRecords, medicines] = await Promise.all([
      patientModel.listPatients(),
      doctorModel.listDoctors(),
      medicalRecordModel.listMedicalRecords(),
      pharmacyModel.listMedicines()
    ]);
    return res.status(400).render('prescriptions/form', {
      title: 'New Prescription - CityCare HMS',
      patients,
      doctors,
      medicalRecords,
      medicines,
      formData: { ...header, ...firstItem },
      errors: [normalizePgError(err)]
    });
  }
}

async function show(req, res, next) {
  try {
    const prescriptionId = Number(req.params.id);
    const [details, medicines] = await Promise.all([
      prescriptionModel.getPrescriptionById(prescriptionId),
      pharmacyModel.listMedicines()
    ]);
    if (!details) {
      return res.status(404).render('errors/404', { title: 'Prescription Not Found', requestedUrl: req.originalUrl });
    }
    return res.render('prescriptions/show', {
      title: `${details.prescription.prescription_code} - Prescription`,
      ...details,
      medicines
    });
  } catch (err) {
    return next(err);
  }
}

async function addItem(req, res, next) {
  const prescriptionId = Number(req.params.id);
  const item = {
    medicine_id: Number(req.body.medicine_id),
    dosage: cleanString(req.body.dosage),
    frequency: cleanString(req.body.frequency),
    duration_days: Number(req.body.duration_days),
    quantity: Number(req.body.quantity),
    instructions: cleanString(req.body.instructions)
  };
  if (
    !isPositiveInt(item.medicine_id) ||
    !isNonEmpty(item.dosage) ||
    !isNonEmpty(item.frequency) ||
    !isPositiveInt(item.duration_days) ||
    !isPositiveInt(item.quantity)
  ) {
    setFlash(req, 'danger', 'Please complete all medicine item fields with valid positive duration and quantity.');
    return res.redirect(`/prescriptions/${prescriptionId}`);
  }
  try {
    await prescriptionModel.addPrescriptionItem(prescriptionId, item, getUserContext(req));
    setFlash(req, 'success', 'Medicine added to prescription.');
    return res.redirect(`/prescriptions/${prescriptionId}`);
  } catch (err) {
    setFlash(req, 'danger', normalizePgError(err));
    return res.redirect(`/prescriptions/${prescriptionId}`);
  }
}

async function dispense(req, res) {
  const prescriptionId = Number(req.params.id);
  try {
    const updated = await prescriptionModel.dispensePrescription(prescriptionId, getUserContext(req));
    setFlash(req, 'success', `Prescription ${updated.prescription_code} dispensed and pharmacy stock deducted atomically.`);
    return res.redirect(`/prescriptions/${prescriptionId}`);
  } catch (err) {
    setFlash(req, 'danger', normalizePgError(err));
    return res.redirect(`/prescriptions/${prescriptionId}`);
  }
}

async function cancel(req, res) {
  const prescriptionId = Number(req.params.id);
  try {
    const updated = await prescriptionModel.cancelPrescription(prescriptionId, getUserContext(req));
    setFlash(req, 'warning', `Prescription ${updated.prescription_code} cancelled.`);
    return res.redirect(`/prescriptions/${prescriptionId}`);
  } catch (err) {
    setFlash(req, 'danger', normalizePgError(err));
    return res.redirect(`/prescriptions/${prescriptionId}`);
  }
}

module.exports = {
  index,
  showNewForm,
  create,
  show,
  addItem,
  dispense,
  cancel
};
