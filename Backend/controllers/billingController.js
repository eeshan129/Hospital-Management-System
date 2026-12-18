const billingModel = require('../models/billingModel');
const patientModel = require('../models/patientModel');
const appointmentModel = require('../models/appointmentModel');
const { setFlash, getUserContext } = require('../middleware/auth');
const {
  cleanString,
  isNonEmpty,
  isPositiveInt,
  isPositiveNumber,
  isNonNegativeNumber,
  isValidDate,
  getTodayLocalDate,
  addDaysLocalDate,
  normalizePgError
} = require('../utils/validators');

const VALID_ITEM_TYPES = ['Consultation', 'Medicine', 'Lab', 'Procedure', 'Room', 'Other'];
const VALID_PAYMENT_METHODS = ['Cash', 'Card', 'Bank Transfer', 'Insurance'];

async function index(req, res, next) {
  try {
    const filters = {
      search: cleanString(req.query.search),
      status: cleanString(req.query.status)
    };
    const bills = await billingModel.listBills(filters);
    return res.render('billing/index', {
      title: 'Billing & Payments - CityCare HMS',
      bills,
      filters
    });
  } catch (err) {
    return next(err);
  }
}

async function showNewForm(req, res, next) {
  try {
    const [patients, appointments] = await Promise.all([
      patientModel.listPatients(),
      appointmentModel.listAppointments()
    ]);
    const today = getTodayLocalDate();
    const due = addDaysLocalDate(14);
    return res.render('billing/form', {
      title: 'Generate Patient Bill - CityCare HMS',
      patients,
      appointments,
      itemTypes: VALID_ITEM_TYPES,
      formData: {
        patient_id: req.query.patientId || '',
        appointment_id: req.query.appointmentId || '',
        bill_date: today,
        due_date: due,
        item_type: 'Consultation',
        quantity: 1,
        unit_price: 2000
      },
      errors: []
    });
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  const rawApptId = cleanString(req.body.appointment_id);
  const billData = {
    patient_id: Number(req.body.patient_id),
    appointment_id: rawApptId ? Number(rawApptId) : null,
    bill_date: cleanString(req.body.bill_date),
    due_date: cleanString(req.body.due_date),
    notes: cleanString(req.body.notes)
  };
  const firstItem = {
    item_type: cleanString(req.body.item_type),
    description: cleanString(req.body.description),
    quantity: Number(req.body.quantity),
    unit_price: Number(req.body.unit_price)
  };

  const errors = [];
  if (!isPositiveInt(billData.patient_id)) errors.push('Please select a patient.');
  if (rawApptId && !isPositiveInt(billData.appointment_id)) errors.push('Please select a valid linked appointment.');
  if (!isValidDate(billData.bill_date)) errors.push('Valid bill date is required.');
  if (!isValidDate(billData.due_date)) errors.push('Valid due date is required.');
  if (isValidDate(billData.bill_date) && isValidDate(billData.due_date) && billData.due_date < billData.bill_date) {
    errors.push('Due date cannot be earlier than bill date.');
  }
  if (!VALID_ITEM_TYPES.includes(firstItem.item_type)) errors.push('Select a valid initial bill item type.');
  if (!isNonEmpty(firstItem.description)) errors.push('Initial bill item description is required.');
  if (!isPositiveInt(firstItem.quantity)) errors.push('Item quantity must be a positive integer.');
  if (!isNonNegativeNumber(firstItem.unit_price)) errors.push('Item unit price must be 0 or greater.');

  try {
    if (errors.length > 0) {
      const [patients, appointments] = await Promise.all([
        patientModel.listPatients(),
        appointmentModel.listAppointments()
      ]);
      return res.status(400).render('billing/form', {
        title: 'Generate Patient Bill - CityCare HMS',
        patients,
        appointments,
        itemTypes: VALID_ITEM_TYPES,
        formData: { ...billData, ...firstItem },
        errors
      });
    }

    const created = await billingModel.createBill(billData, firstItem, getUserContext(req));
    setFlash(req, 'success', `Invoice ${created.invoice_number} generated.`);
    return res.redirect(`/billing/${created.bill_id}`);
  } catch (err) {
    const [patients, appointments] = await Promise.all([
      patientModel.listPatients(),
      appointmentModel.listAppointments()
    ]);
    return res.status(400).render('billing/form', {
      title: 'Generate Patient Bill - CityCare HMS',
      patients,
      appointments,
      itemTypes: VALID_ITEM_TYPES,
      formData: { ...billData, ...firstItem },
      errors: [normalizePgError(err)]
    });
  }
}

async function show(req, res, next) {
  try {
    const billId = Number(req.params.id);
    const details = await billingModel.getBillById(billId);
    if (!details) {
      return res.status(404).render('errors/404', { title: 'Invoice Not Found', requestedUrl: req.originalUrl });
    }
    return res.render('billing/show', {
      title: `Invoice ${details.bill.invoice_number} - Billing`,
      ...details,
      itemTypes: VALID_ITEM_TYPES,
      paymentMethods: VALID_PAYMENT_METHODS
    });
  } catch (err) {
    return next(err);
  }
}

async function addItem(req, res) {
  const billId = Number(req.params.id);
  const item = {
    item_type: cleanString(req.body.item_type),
    description: cleanString(req.body.description),
    quantity: Number(req.body.quantity),
    unit_price: Number(req.body.unit_price)
  };
  if (
    !VALID_ITEM_TYPES.includes(item.item_type) ||
    !isNonEmpty(item.description) ||
    !isPositiveInt(item.quantity) ||
    !isNonNegativeNumber(item.unit_price)
  ) {
    setFlash(req, 'danger', 'Provide valid item type, description, positive quantity, and non-negative unit price.');
    return res.redirect(`/billing/${billId}`);
  }

  try {
    await billingModel.addBillItem(billId, item, getUserContext(req));
    setFlash(req, 'success', 'Line item added and invoice total recalculated.');
    return res.redirect(`/billing/${billId}`);
  } catch (err) {
    setFlash(req, 'danger', normalizePgError(err));
    return res.redirect(`/billing/${billId}`);
  }
}

async function removeItem(req, res) {
  const billId = Number(req.params.id);
  const itemId = Number(req.params.itemId);
  try {
    await billingModel.removeBillItem(billId, itemId, getUserContext(req));
    setFlash(req, 'success', 'Line item removed and invoice total updated.');
    return res.redirect(`/billing/${billId}`);
  } catch (err) {
    setFlash(req, 'danger', normalizePgError(err));
    return res.redirect(`/billing/${billId}`);
  }
}

async function recordPayment(req, res) {
  const billId = Number(req.params.id);
  const amount = Number(req.body.amount);
  const paymentMethod = cleanString(req.body.payment_method);
  const notes = cleanString(req.body.notes);

  if (!isPositiveNumber(amount)) {
    setFlash(req, 'danger', 'Payment amount must be greater than zero.');
    return res.redirect(`/billing/${billId}`);
  }
  if (!VALID_PAYMENT_METHODS.includes(paymentMethod)) {
    setFlash(req, 'danger', 'Please select a valid payment method.');
    return res.redirect(`/billing/${billId}`);
  }

  try {
    const result = await billingModel.recordPayment(
      billId,
      { amount, payment_method: paymentMethod, notes },
      getUserContext(req)
    );
    setFlash(
      req,
      'success',
      `Payment ${result.payment_reference} recorded. Invoice status is now ${result.new_status}.`
    );
    return res.redirect(`/billing/${billId}`);
  } catch (err) {
    setFlash(req, 'danger', normalizePgError(err));
    return res.redirect(`/billing/${billId}`);
  }
}

async function cancelBill(req, res) {
  const billId = Number(req.params.id);
  try {
    await billingModel.cancelBill(billId, getUserContext(req));
    setFlash(req, 'warning', 'Invoice cancelled.');
    return res.redirect(`/billing/${billId}`);
  } catch (err) {
    setFlash(req, 'danger', normalizePgError(err));
    return res.redirect(`/billing/${billId}`);
  }
}

module.exports = {
  index,
  showNewForm,
  create,
  show,
  addItem,
  removeItem,
  recordPayment,
  cancelBill
};
