const pharmacyModel = require('../models/pharmacyModel');
const { setFlash, getUserContext } = require('../middleware/auth');
const {
  cleanString,
  isNonEmpty,
  isPositiveInt,
  isNonNegativeInt,
  isNonNegativeNumber,
  isValidDate,
  formatDate,
  normalizePgError
} = require('../utils/validators');

function validateMedicineBody(body, isNew = true) {
  const data = {
    medicine_name: cleanString(body.medicine_name),
    category: cleanString(body.category),
    manufacturer: cleanString(body.manufacturer),
    unit: cleanString(body.unit),
    unit_price: Number(body.unit_price),
    reorder_level: Number(body.reorder_level),
    expiry_date: cleanString(body.expiry_date),
    initial_stock: isNew ? Number(body.initial_stock || 0) : 0
  };
  const errors = [];
  if (!isNonEmpty(data.medicine_name)) errors.push('Medicine name is required.');
  if (!isNonEmpty(data.category)) errors.push('Category is required.');
  if (!isNonEmpty(data.manufacturer)) errors.push('Manufacturer is required.');
  if (!isNonEmpty(data.unit)) errors.push('Unit (e.g., Tablet, Capsule, Bottle) is required.');
  if (!isNonNegativeNumber(data.unit_price)) errors.push('Unit price must be 0 or greater.');
  if (!isNonNegativeInt(data.reorder_level)) errors.push('Reorder level must be a non-negative integer.');
  if (!isValidDate(data.expiry_date)) errors.push('Valid expiry date is required.');
  if (isNew && !isNonNegativeInt(data.initial_stock)) errors.push('Initial stock must be a non-negative integer.');
  return { data, errors };
}

async function index(req, res, next) {
  try {
    const filters = {
      search: cleanString(req.query.search),
      stockFilter: cleanString(req.query.stockFilter),
      category: cleanString(req.query.category)
    };
    const [medicines, categories, recentTransactions] = await Promise.all([
      pharmacyModel.listMedicines(filters),
      pharmacyModel.listCategories(),
      pharmacyModel.listRecentTransactions(20)
    ]);
    return res.render('pharmacy/index', {
      title: 'Pharmacy & Inventory - CityCare HMS',
      medicines,
      categories,
      recentTransactions,
      filters
    });
  } catch (err) {
    return next(err);
  }
}

function showNewForm(req, res) {
  return res.render('pharmacy/form', {
    title: 'Add Medicine - CityCare HMS',
    medicine: null,
    formData: { unit: 'Tablet', reorder_level: 20, initial_stock: 0 },
    errors: []
  });
}

async function create(req, res, next) {
  const { data, errors } = validateMedicineBody(req.body, true);
  if (errors.length > 0) {
    return res.status(400).render('pharmacy/form', {
      title: 'Add Medicine - CityCare HMS',
      medicine: null,
      formData: data,
      errors
    });
  }
  try {
    const created = await pharmacyModel.createMedicine(data, getUserContext(req));
    setFlash(req, 'success', `Medicine "${created.medicine_name}" added to pharmacy catalog.`);
    return res.redirect(`/pharmacy/${created.medicine_id}`);
  } catch (err) {
    if (err.code) {
      return res.status(400).render('pharmacy/form', {
        title: 'Add Medicine - CityCare HMS',
        medicine: null,
        formData: data,
        errors: [normalizePgError(err)]
      });
    }
    return next(err);
  }
}

async function show(req, res, next) {
  try {
    const medicineId = Number(req.params.id);
    const details = await pharmacyModel.getMedicineById(medicineId);
    if (!details) {
      return res.status(404).render('errors/404', { title: 'Medicine Not Found', requestedUrl: req.originalUrl });
    }
    return res.render('pharmacy/show', {
      title: `${details.medicine.medicine_name} - Pharmacy`,
      ...details
    });
  } catch (err) {
    return next(err);
  }
}

async function showEditForm(req, res, next) {
  try {
    const medicineId = Number(req.params.id);
    const details = await pharmacyModel.getMedicineById(medicineId);
    if (!details) {
      return res.status(404).render('errors/404', { title: 'Medicine Not Found', requestedUrl: req.originalUrl });
    }
    return res.render('pharmacy/form', {
      title: `Edit ${details.medicine.medicine_name} - CityCare HMS`,
      medicine: details.medicine,
      formData: {
        ...details.medicine,
        expiry_date: formatDate(details.medicine.expiry_date)
      },
      errors: []
    });
  } catch (err) {
    return next(err);
  }
}

async function update(req, res, next) {
  const medicineId = Number(req.params.id);
  const { data, errors } = validateMedicineBody(req.body, false);
  if (errors.length > 0) {
    return res.status(400).render('pharmacy/form', {
      title: 'Edit Medicine - CityCare HMS',
      medicine: { medicine_id: medicineId },
      formData: data,
      errors
    });
  }
  try {
    const updated = await pharmacyModel.updateMedicine(medicineId, data, getUserContext(req));
    if (!updated) {
      return res.status(404).render('errors/404', { title: 'Medicine Not Found', requestedUrl: req.originalUrl });
    }
    setFlash(req, 'success', `${updated.medicine_name} updated.`);
    return res.redirect(`/pharmacy/${medicineId}`);
  } catch (err) {
    if (err.code) {
      return res.status(400).render('pharmacy/form', {
        title: 'Edit Medicine - CityCare HMS',
        medicine: { medicine_id: medicineId },
        formData: data,
        errors: [normalizePgError(err)]
      });
    }
    return next(err);
  }
}

async function recordStockMovement(req, res) {
  const medicineId = Number(req.params.id);
  const transactionType = cleanString(req.body.transaction_type);
  const rawQty = Number(req.body.quantity);
  const adjustmentDirection = cleanString(req.body.adjustment_direction);
  const referenceNote = cleanString(req.body.reference_note);

  if (!['RESTOCK', 'DISPENSE', 'EXPIRED', 'ADJUSTMENT'].includes(transactionType)) {
    setFlash(req, 'danger', 'Invalid transaction type.');
    return res.redirect(`/pharmacy/${medicineId}`);
  }
  if (!isPositiveInt(rawQty)) {
    setFlash(req, 'danger', 'Quantity must be a positive whole number.');
    return res.redirect(`/pharmacy/${medicineId}`);
  }
  if (!isNonEmpty(referenceNote)) {
    setFlash(req, 'danger', 'Reference note is required for stock movement audit.');
    return res.redirect(`/pharmacy/${medicineId}`);
  }

  let quantityChange = rawQty;
  if (transactionType === 'DISPENSE' || transactionType === 'EXPIRED') {
    quantityChange = -rawQty;
  } else if (transactionType === 'ADJUSTMENT') {
    if (!['increase', 'decrease'].includes(adjustmentDirection)) {
      setFlash(req, 'danger', 'Please select a valid adjustment direction (increase or decrease).');
      return res.redirect(`/pharmacy/${medicineId}`);
    }
    if (adjustmentDirection === 'decrease') {
      quantityChange = -rawQty;
    }
  }

  try {
    await pharmacyModel.recordStockMovement(
      {
        medicine_id: medicineId,
        transaction_type: transactionType,
        quantity_change: quantityChange,
        reference_note: referenceNote
      },
      getUserContext(req)
    );
    setFlash(req, 'success', `Stock movement (${transactionType}: ${quantityChange > 0 ? '+' : ''}${quantityChange}) recorded.`);
    return res.redirect(`/pharmacy/${medicineId}`);
  } catch (err) {
    setFlash(req, 'danger', normalizePgError(err));
    return res.redirect(`/pharmacy/${medicineId}`);
  }
}

module.exports = {
  index,
  showNewForm,
  create,
  show,
  showEditForm,
  update,
  recordStockMovement
};
