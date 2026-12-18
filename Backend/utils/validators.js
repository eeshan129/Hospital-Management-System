/**
 * Server-side validation and PostgreSQL error normalization helpers.
 */

function cleanString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function isNonEmpty(value) {
  return cleanString(value).length > 0;
}

function isPositiveInt(value) {
  const num = Number(value);
  return Number.isInteger(num) && num > 0;
}

function isNonNegativeInt(value) {
  const num = Number(value);
  return Number.isInteger(num) && num >= 0;
}

function isPositiveNumber(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0;
}

function isNonNegativeNumber(value) {
  const num = Number(value);
  return Number.isFinite(num) && num >= 0;
}

function isValidDate(value) {
  const str = cleanString(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const d = new Date(`${str}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === str;
}

function isValidTime(value) {
  return /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(cleanString(value));
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanString(value));
}

function normalizePgError(err) {
  if (!err) return 'An unexpected database error occurred.';

  if (err.code === '23505') {
    if (err.constraint === 'uq_doctor_active_slot') {
      return 'Scheduling conflict: the selected doctor already has an active appointment at that date and time.';
    }
    if (err.constraint === 'uq_prescription_medicine') {
      return 'This medicine is already included in the prescription.';
    }
    if (err.detail && err.detail.includes('email')) {
      return 'An account or record with this email address already exists.';
    }
    if (err.detail && err.detail.includes('username')) {
      return 'This username is already taken.';
    }
    if (err.detail && err.detail.includes('license_number')) {
      return 'A doctor with this medical license number already exists.';
    }
    if (err.detail && err.detail.includes('medicine_name')) {
      return 'A medicine with this name already exists in the catalog.';
    }
    return 'A duplicate record already exists for a unique field.';
  }

  if (err.code === '23503' || err.code === '23001') {
    return 'Cannot complete operation because this record is referenced by other hospital records (referential integrity protection).';
  }

  if (err.code === '23514') {
    if (err.constraint === 'chk_paid_not_exceeding_total') {
      return 'Paid amount cannot exceed the total bill amount.';
    }
    if (err.constraint === 'chk_doctor_shift_window') {
      return 'Doctor shift end time must be later than shift start time.';
    }
    if (err.constraint === 'chk_followup_after_visit') {
      return 'Follow-up date cannot be earlier than the visit date.';
    }
    if (err.constraint === 'chk_bill_due_after_bill') {
      return 'Bill due date cannot be earlier than the bill date.';
    }
    return 'Submitted values failed a database validation constraint.';
  }

  if (err.code === 'P0001') {
    return err.message;
  }

  return err.message || 'Database operation failed.';
}

function formatCurrency(amount) {
  const num = Number(amount || 0);
  return `Rs ${num.toLocaleString('en-PK', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

function formatLocalDate(d) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getTodayLocalDate() {
  return formatLocalDate(new Date());
}

function addDaysLocalDate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return formatLocalDate(d);
}

function formatDate(value) {
  if (!value) return '-';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return formatLocalDate(d);
}

function formatDateTime(value) {
  if (!value) return '-';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-PK', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

module.exports = {
  cleanString,
  isNonEmpty,
  isPositiveInt,
  isNonNegativeInt,
  isPositiveNumber,
  isNonNegativeNumber,
  isValidDate,
  isValidTime,
  isValidEmail,
  normalizePgError,
  formatCurrency,
  formatLocalDate,
  getTodayLocalDate,
  addDaysLocalDate,
  formatDate,
  formatDateTime
};
