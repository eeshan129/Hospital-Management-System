-- ============================================================================
-- CityCare Hospital Management System (ADBMS Project)
-- Complete PostgreSQL / Neon PostgreSQL Database Script
-- ============================================================================
-- STRUCTURE:
--   PART 1: EXECUTABLE INITIALIZATION (Safe / Idempotent)
--     1A. Normalized 3NF Schema, Sequences, Primary/Foreign Keys & Constraints
--     1B. Indexes (B-Tree, Expression, Composite & Partial Unique Indexes)
--     1C. Operational & Reporting Views
--     1D. PL/pgSQL Functions & Explicit Cursors (DECLARE / OPEN / FETCH / CLOSE)
--     1E. Triggers (Timestamps, Stock Protection, Bill Sync & Audit Logging)
--     1F. Sample Seed Data (Roles, Departments, Doctors, Staff, Patients, etc.)
--
--   PART 2: DEMONSTRATION & VERIFICATION QUERIES (Run Manually for Viva / Testing)
--     2A. Joins (INNER, LEFT, RIGHT, Multi-Table)
--     2B. Correlated & Scalar Subqueries
--     2C. View & PL/pgSQL Function Calls
--     2D. PL/pgSQL Cursor Execution
--     2E. Transactions & ACID (BEGIN / COMMIT / ROLLBACK) Demonstrations
--     2F. Query Optimization (EXPLAIN ANALYZE)
-- ============================================================================


-- 1A. SCHEMA, SEQUENCES, TABLES & CONSTRAINTS

-- ============================================================================
-- CityCare Hospital Management System (ADBMS Project)
-- Normalized Relational Schema (3NF) - PostgreSQL 18 / Neon PostgreSQL
-- ============================================================================

-- 1. ROLES
CREATE TABLE IF NOT EXISTS roles (
    role_id     SERIAL PRIMARY KEY,
    role_name   VARCHAR(30) NOT NULL UNIQUE
                CHECK (role_name IN ('Administrator', 'Doctor', 'Receptionist', 'Pharmacist')),
    description TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. USERS
CREATE TABLE IF NOT EXISTS users (
    user_id       SERIAL PRIMARY KEY,
    username      VARCHAR(50) NOT NULL UNIQUE,
    email         VARCHAR(120) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name     VARCHAR(120) NOT NULL,
    role_id       INTEGER NOT NULL REFERENCES roles(role_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    is_active     BOOLEAN NOT NULL DEFAULT TRUE,
    last_login_at TIMESTAMPTZ,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. DEPARTMENTS
CREATE TABLE IF NOT EXISTS departments (
    department_id     SERIAL PRIMARY KEY,
    department_code   VARCHAR(20) NOT NULL UNIQUE,
    department_name   VARCHAR(100) NOT NULL UNIQUE,
    floor_location    VARCHAR(60) NOT NULL,
    contact_extension VARCHAR(20),
    description       TEXT,
    is_active         BOOLEAN NOT NULL DEFAULT TRUE,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. DOCTORS
CREATE SEQUENCE IF NOT EXISTS doctor_code_seq START WITH 6;

CREATE TABLE IF NOT EXISTS doctors (
    doctor_id        SERIAL PRIMARY KEY,
    doctor_code      VARCHAR(20) NOT NULL UNIQUE,
    user_id          INTEGER UNIQUE REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE SET NULL,
    department_id    INTEGER NOT NULL REFERENCES departments(department_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    full_name        VARCHAR(120) NOT NULL,
    specialization   VARCHAR(100) NOT NULL,
    qualification    VARCHAR(120) NOT NULL,
    license_number   VARCHAR(60) NOT NULL UNIQUE,
    phone            VARCHAR(30) NOT NULL,
    email            VARCHAR(120) NOT NULL UNIQUE,
    consultation_fee NUMERIC(10, 2) NOT NULL DEFAULT 1500.00 CHECK (consultation_fee >= 0),
    available_days   VARCHAR(100) NOT NULL DEFAULT 'Mon-Fri',
    shift_start      TIME NOT NULL DEFAULT '09:00:00',
    shift_end        TIME NOT NULL DEFAULT '17:00:00',
    is_available     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_doctor_shift_window CHECK (shift_end > shift_start)
);

-- 5. STAFF
CREATE SEQUENCE IF NOT EXISTS staff_code_seq START WITH 6;

CREATE TABLE IF NOT EXISTS staff (
    staff_id        SERIAL PRIMARY KEY,
    staff_code      VARCHAR(20) NOT NULL UNIQUE,
    user_id         INTEGER UNIQUE REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE SET NULL,
    department_id   INTEGER REFERENCES departments(department_id) ON UPDATE CASCADE ON DELETE SET NULL,
    full_name       VARCHAR(120) NOT NULL,
    job_title       VARCHAR(80) NOT NULL,
    employment_type VARCHAR(30) NOT NULL DEFAULT 'Full-Time'
                    CHECK (employment_type IN ('Full-Time', 'Part-Time', 'Contract')),
    phone           VARCHAR(30) NOT NULL,
    email           VARCHAR(120) NOT NULL UNIQUE,
    hire_date       DATE NOT NULL DEFAULT CURRENT_DATE,
    salary          NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (salary >= 0),
    status          VARCHAR(20) NOT NULL DEFAULT 'Active'
                    CHECK (status IN ('Active', 'On Leave', 'Inactive')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. PATIENTS
CREATE SEQUENCE IF NOT EXISTS patient_code_seq START WITH 1001;

CREATE TABLE IF NOT EXISTS patients (
    patient_id              SERIAL PRIMARY KEY,
    patient_code            VARCHAR(20) NOT NULL UNIQUE
                            DEFAULT ('PAT-' || TO_CHAR(CURRENT_DATE, 'YYYY') || '-' || LPAD(nextval('patient_code_seq')::TEXT, 4, '0')),
    full_name               VARCHAR(120) NOT NULL,
    date_of_birth           DATE NOT NULL CHECK (date_of_birth <= CURRENT_DATE),
    gender                  VARCHAR(15) NOT NULL CHECK (gender IN ('Male', 'Female', 'Other')),
    blood_group             VARCHAR(5)
                            CHECK (blood_group IS NULL OR blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
    phone                   VARCHAR(30) NOT NULL,
    email                   VARCHAR(120),
    address                 TEXT NOT NULL,
    emergency_contact_name  VARCHAR(120),
    emergency_contact_phone VARCHAR(30),
    allergies               TEXT,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. APPOINTMENTS
CREATE SEQUENCE IF NOT EXISTS appointment_code_seq START WITH 1001;

CREATE TABLE IF NOT EXISTS appointments (
    appointment_id    SERIAL PRIMARY KEY,
    appointment_code  VARCHAR(25) NOT NULL UNIQUE
                      DEFAULT ('APT-' || TO_CHAR(CURRENT_DATE, 'YYYY') || '-' || LPAD(nextval('appointment_code_seq')::TEXT, 4, '0')),
    patient_id        INTEGER NOT NULL REFERENCES patients(patient_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    doctor_id         INTEGER NOT NULL REFERENCES doctors(doctor_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    booked_by_user_id INTEGER REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE SET NULL,
    appointment_date  DATE NOT NULL,
    appointment_time  TIME NOT NULL,
    reason            TEXT NOT NULL,
    status            VARCHAR(20) NOT NULL DEFAULT 'Scheduled'
                      CHECK (status IN ('Scheduled', 'Confirmed', 'Completed', 'Cancelled', 'No-Show')),
    notes             TEXT,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. MEDICAL RECORDS
CREATE TABLE IF NOT EXISTS medical_records (
    record_id       SERIAL PRIMARY KEY,
    patient_id      INTEGER NOT NULL REFERENCES patients(patient_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    doctor_id       INTEGER NOT NULL REFERENCES doctors(doctor_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    appointment_id  INTEGER UNIQUE REFERENCES appointments(appointment_id) ON UPDATE CASCADE ON DELETE SET NULL,
    visit_date      DATE NOT NULL DEFAULT CURRENT_DATE,
    symptoms        TEXT NOT NULL,
    diagnosis       VARCHAR(255) NOT NULL,
    treatment_notes TEXT NOT NULL,
    follow_up_date  DATE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_followup_after_visit CHECK (follow_up_date IS NULL OR follow_up_date >= visit_date)
);

-- 9. PRESCRIPTIONS
CREATE SEQUENCE IF NOT EXISTS prescription_code_seq START WITH 1001;

CREATE TABLE IF NOT EXISTS prescriptions (
    prescription_id   SERIAL PRIMARY KEY,
    prescription_code VARCHAR(25) NOT NULL UNIQUE
                      DEFAULT ('RX-' || TO_CHAR(CURRENT_DATE, 'YYYY') || '-' || LPAD(nextval('prescription_code_seq')::TEXT, 4, '0')),
    patient_id        INTEGER NOT NULL REFERENCES patients(patient_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    doctor_id         INTEGER NOT NULL REFERENCES doctors(doctor_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    medical_record_id INTEGER REFERENCES medical_records(record_id) ON UPDATE CASCADE ON DELETE SET NULL,
    prescribed_date   DATE NOT NULL DEFAULT CURRENT_DATE,
    notes             TEXT,
    status            VARCHAR(20) NOT NULL DEFAULT 'Pending'
                      CHECK (status IN ('Pending', 'Dispensed', 'Cancelled')),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. MEDICINES
CREATE SEQUENCE IF NOT EXISTS medicine_code_seq START WITH 101;

CREATE TABLE IF NOT EXISTS medicines (
    medicine_id    SERIAL PRIMARY KEY,
    medicine_code  VARCHAR(25) NOT NULL UNIQUE
                   DEFAULT ('MED-' || LPAD(nextval('medicine_code_seq')::TEXT, 4, '0')),
    medicine_name  VARCHAR(120) NOT NULL UNIQUE,
    category       VARCHAR(60) NOT NULL,
    manufacturer   VARCHAR(100) NOT NULL,
    unit           VARCHAR(30) NOT NULL DEFAULT 'Tablet',
    unit_price     NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0),
    stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
    reorder_level  INTEGER NOT NULL DEFAULT 20 CHECK (reorder_level >= 0),
    expiry_date    DATE NOT NULL,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. PRESCRIPTION ITEMS
CREATE TABLE IF NOT EXISTS prescription_items (
    prescription_item_id SERIAL PRIMARY KEY,
    prescription_id      INTEGER NOT NULL REFERENCES prescriptions(prescription_id) ON UPDATE CASCADE ON DELETE CASCADE,
    medicine_id          INTEGER NOT NULL REFERENCES medicines(medicine_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    dosage               VARCHAR(60) NOT NULL,
    frequency            VARCHAR(60) NOT NULL,
    duration_days        INTEGER NOT NULL CHECK (duration_days > 0),
    quantity             INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    instructions         TEXT,
    CONSTRAINT uq_prescription_medicine UNIQUE (prescription_id, medicine_id)
);

-- 12. INVENTORY TRANSACTIONS
CREATE TABLE IF NOT EXISTS inventory_transactions (
    transaction_id       SERIAL PRIMARY KEY,
    medicine_id          INTEGER NOT NULL REFERENCES medicines(medicine_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    performed_by_user_id INTEGER REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE SET NULL,
    prescription_id      INTEGER REFERENCES prescriptions(prescription_id) ON UPDATE CASCADE ON DELETE SET NULL,
    transaction_type     VARCHAR(20) NOT NULL
                         CHECK (transaction_type IN ('RESTOCK', 'DISPENSE', 'ADJUSTMENT', 'EXPIRED')),
    quantity_change      INTEGER NOT NULL CHECK (quantity_change <> 0),
    reference_note       TEXT NOT NULL,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_inventory_direction CHECK (
        (transaction_type = 'RESTOCK' AND quantity_change > 0) OR
        (transaction_type IN ('DISPENSE', 'EXPIRED') AND quantity_change < 0) OR
        (transaction_type = 'ADJUSTMENT' AND quantity_change <> 0)
    )
);

-- 13. BILLS
CREATE SEQUENCE IF NOT EXISTS invoice_number_seq START WITH 1001;

CREATE TABLE IF NOT EXISTS bills (
    bill_id              SERIAL PRIMARY KEY,
    invoice_number       VARCHAR(30) NOT NULL UNIQUE
                         DEFAULT ('INV-' || TO_CHAR(CURRENT_DATE, 'YYYY') || '-' || LPAD(nextval('invoice_number_seq')::TEXT, 4, '0')),
    patient_id           INTEGER NOT NULL REFERENCES patients(patient_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    appointment_id       INTEGER REFERENCES appointments(appointment_id) ON UPDATE CASCADE ON DELETE SET NULL,
    generated_by_user_id INTEGER REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE SET NULL,
    bill_date            DATE NOT NULL DEFAULT CURRENT_DATE,
    due_date             DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '14 days')::DATE,
    total_amount         NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (total_amount >= 0),
    paid_amount          NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (paid_amount >= 0),
    status               VARCHAR(20) NOT NULL DEFAULT 'Unpaid'
                         CHECK (status IN ('Unpaid', 'Partial', 'Paid', 'Cancelled')),
    notes                TEXT,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_bill_due_after_bill CHECK (due_date >= bill_date),
    CONSTRAINT chk_paid_not_exceeding_total CHECK (paid_amount <= total_amount)
);

-- 14. BILL ITEMS
CREATE TABLE IF NOT EXISTS bill_items (
    bill_item_id SERIAL PRIMARY KEY,
    bill_id      INTEGER NOT NULL REFERENCES bills(bill_id) ON UPDATE CASCADE ON DELETE CASCADE,
    item_type    VARCHAR(30) NOT NULL
                 CHECK (item_type IN ('Consultation', 'Medicine', 'Lab', 'Procedure', 'Room', 'Other')),
    description  VARCHAR(200) NOT NULL,
    quantity     INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    unit_price   NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0),
    line_total   NUMERIC(12, 2) GENERATED ALWAYS AS (quantity * unit_price) STORED
);

-- 15. PAYMENTS
CREATE SEQUENCE IF NOT EXISTS payment_ref_seq START WITH 1001;

CREATE TABLE IF NOT EXISTS payments (
    payment_id          SERIAL PRIMARY KEY,
    payment_reference   VARCHAR(40) NOT NULL UNIQUE
                        DEFAULT ('PAY-' || TO_CHAR(CURRENT_DATE, 'YYYY') || '-' || LPAD(nextval('payment_ref_seq')::TEXT, 5, '0')),
    bill_id             INTEGER NOT NULL REFERENCES bills(bill_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    received_by_user_id INTEGER REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE SET NULL,
    amount              NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    payment_method      VARCHAR(30) NOT NULL
                        CHECK (payment_method IN ('Cash', 'Card', 'Bank Transfer', 'Insurance')),
    payment_date        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    notes               TEXT
);

-- 16. AUDIT LOGS
CREATE TABLE IF NOT EXISTS audit_logs (
    audit_id   BIGSERIAL PRIMARY KEY,
    user_id    INTEGER REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE SET NULL,
    username   VARCHAR(50),
    action     VARCHAR(50) NOT NULL,
    table_name VARCHAR(60) NOT NULL,
    record_id  VARCHAR(60),
    old_values JSONB,
    new_values JSONB,
    details    TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. EXPRESS SESSION STORE (connect-pg-simple)
CREATE TABLE IF NOT EXISTS user_sessions (
    sid    VARCHAR NOT NULL PRIMARY KEY,
    sess   JSON NOT NULL,
    expire TIMESTAMP(6) NOT NULL
);

-- 1B. INDEXES

-- ============================================================================
-- CityCare Hospital Management System - Indexes
-- ============================================================================

-- Patients: fast lookup by code, name (case-insensitive pattern), and phone
CREATE INDEX IF NOT EXISTS idx_patients_full_name_lower
    ON patients (LOWER(full_name));
CREATE INDEX IF NOT EXISTS idx_patients_phone
    ON patients (phone);

-- Doctors: department filtering, specialization search, availability
CREATE INDEX IF NOT EXISTS idx_doctors_department_id
    ON doctors (department_id);
CREATE INDEX IF NOT EXISTS idx_doctors_specialization_lower
    ON doctors (LOWER(specialization));
CREATE INDEX IF NOT EXISTS idx_doctors_full_name_lower
    ON doctors (LOWER(full_name));

-- Appointments: conflict prevention (partial unique index) + date/status queries
CREATE UNIQUE INDEX IF NOT EXISTS uq_doctor_active_slot
    ON appointments (doctor_id, appointment_date, appointment_time)
    WHERE status IN ('Scheduled', 'Confirmed');

CREATE INDEX IF NOT EXISTS idx_appointments_date_status
    ON appointments (appointment_date, status);
CREATE INDEX IF NOT EXISTS idx_appointments_doctor_date
    ON appointments (doctor_id, appointment_date, appointment_time);
CREATE INDEX IF NOT EXISTS idx_appointments_patient_id
    ON appointments (patient_id);

-- Medical Records & Prescriptions
CREATE INDEX IF NOT EXISTS idx_medical_records_patient_date
    ON medical_records (patient_id, visit_date DESC);
CREATE INDEX IF NOT EXISTS idx_prescriptions_patient_status
    ON prescriptions (patient_id, status);
CREATE INDEX IF NOT EXISTS idx_prescriptions_doctor_id
    ON prescriptions (doctor_id);

-- Pharmacy & Inventory
CREATE INDEX IF NOT EXISTS idx_medicines_name_lower
    ON medicines (LOWER(medicine_name) text_pattern_ops);
CREATE INDEX IF NOT EXISTS idx_medicines_category
    ON medicines (category);
CREATE INDEX IF NOT EXISTS idx_medicines_low_stock
    ON medicines (stock_quantity, reorder_level);
CREATE INDEX IF NOT EXISTS idx_inventory_tx_medicine_created
    ON inventory_transactions (medicine_id, created_at DESC);

-- Billing & Payments
CREATE INDEX IF NOT EXISTS idx_bills_patient_status
    ON bills (patient_id, status);
CREATE INDEX IF NOT EXISTS idx_bills_status_due_date
    ON bills (status, due_date);
CREATE INDEX IF NOT EXISTS idx_bill_items_bill_id
    ON bill_items (bill_id);
CREATE INDEX IF NOT EXISTS idx_payments_bill_id
    ON payments (bill_id);

-- Audit Logs & Sessions
CREATE INDEX IF NOT EXISTS idx_audit_logs_table_created
    ON audit_logs (table_name, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_created
    ON audit_logs (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expire
    ON user_sessions (expire);

-- 1C. VIEWS

-- ============================================================================
-- CityCare Hospital Management System - PostgreSQL Views
-- ============================================================================

-- 1. Patient Appointment History View
CREATE OR REPLACE VIEW vw_patient_appointment_history AS
SELECT
    a.appointment_id,
    a.appointment_code,
    a.appointment_date,
    a.appointment_time,
    a.status,
    a.reason,
    a.notes,
    p.patient_id,
    p.patient_code,
    p.full_name AS patient_name,
    p.phone AS patient_phone,
    d.doctor_id,
    d.doctor_code,
    d.full_name AS doctor_name,
    d.specialization,
    dept.department_id,
    dept.department_name,
    b.bill_id,
    b.invoice_number,
    b.total_amount AS bill_total,
    b.paid_amount AS bill_paid,
    b.status AS bill_status
FROM appointments a
INNER JOIN patients p ON a.patient_id = p.patient_id
INNER JOIN doctors d ON a.doctor_id = d.doctor_id
INNER JOIN departments dept ON d.department_id = dept.department_id
LEFT JOIN LATERAL (
    SELECT bill_id, invoice_number, total_amount, paid_amount, status
    FROM bills b2
    WHERE b2.appointment_id = a.appointment_id
    ORDER BY (b2.status <> 'Cancelled') DESC, b2.bill_id DESC
    LIMIT 1
) b ON TRUE;

-- 2. Doctor Appointment Schedules View
CREATE OR REPLACE VIEW vw_doctor_schedules AS
SELECT
    d.doctor_id,
    d.doctor_code,
    d.full_name AS doctor_name,
    d.specialization,
    dept.department_name,
    d.available_days,
    d.shift_start,
    d.shift_end,
    d.is_available,
    a.appointment_id,
    a.appointment_code,
    a.appointment_date,
    a.appointment_time,
    a.status AS appointment_status,
    p.patient_id,
    p.patient_code,
    p.full_name AS patient_name
FROM doctors d
INNER JOIN departments dept ON d.department_id = dept.department_id
LEFT JOIN appointments a ON a.doctor_id = d.doctor_id
LEFT JOIN patients p ON a.patient_id = p.patient_id;

-- 3. Outstanding Bills View
CREATE OR REPLACE VIEW vw_outstanding_bills AS
SELECT
    b.bill_id,
    b.invoice_number,
    b.bill_date,
    b.due_date,
    b.total_amount,
    b.paid_amount,
    (b.total_amount - b.paid_amount) AS balance_due,
    b.status,
    p.patient_id,
    p.patient_code,
    p.full_name AS patient_name,
    p.phone AS patient_phone,
    a.appointment_code,
    (CURRENT_DATE - b.due_date) AS days_overdue
FROM bills b
INNER JOIN patients p ON b.patient_id = p.patient_id
LEFT JOIN appointments a ON b.appointment_id = a.appointment_id
WHERE b.status IN ('Unpaid', 'Partial')
  AND (b.total_amount - b.paid_amount) > 0;

-- 4. Pharmacy Stock Status View
CREATE OR REPLACE VIEW vw_pharmacy_stock_status AS
SELECT
    m.medicine_id,
    m.medicine_code,
    m.medicine_name,
    m.category,
    m.manufacturer,
    m.unit,
    m.unit_price,
    m.stock_quantity,
    m.reorder_level,
    m.expiry_date,
    (m.unit_price * m.stock_quantity) AS inventory_value,
    CASE
        WHEN m.stock_quantity = 0 THEN 'Out of Stock'
        WHEN m.stock_quantity <= m.reorder_level THEN 'Low Stock'
        ELSE 'In Stock'
    END AS stock_status,
    CASE
        WHEN m.expiry_date < CURRENT_DATE THEN 'Expired'
        WHEN m.expiry_date <= (CURRENT_DATE + INTERVAL '60 days')::DATE THEN 'Expiring Soon'
        ELSE 'Valid'
    END AS expiry_status
FROM medicines m;

-- 5. Department Statistics View
CREATE OR REPLACE VIEW vw_department_statistics AS
SELECT
    dept.department_id,
    dept.department_code,
    dept.department_name,
    dept.floor_location,
    dept.is_active,
    COUNT(DISTINCT d.doctor_id) AS doctor_count,
    COUNT(DISTINCT s.staff_id) AS staff_count,
    COUNT(DISTINCT a.appointment_id) AS total_appointments,
    COUNT(DISTINCT a.appointment_id) FILTER (WHERE a.status = 'Completed') AS completed_appointments,
    COALESCE(rev.collected_revenue, 0.00) AS collected_revenue
FROM departments dept
LEFT JOIN doctors d ON d.department_id = dept.department_id
LEFT JOIN staff s ON s.department_id = dept.department_id
LEFT JOIN appointments a ON a.doctor_id = d.doctor_id
LEFT JOIN (
    SELECT d2.department_id, COALESCE(SUM(b2.paid_amount), 0.00) AS collected_revenue
    FROM doctors d2
    INNER JOIN appointments a2 ON a2.doctor_id = d2.doctor_id
    INNER JOIN bills b2 ON b2.appointment_id = a2.appointment_id
    WHERE b2.status <> 'Cancelled'
    GROUP BY d2.department_id
) rev ON rev.department_id = dept.department_id
GROUP BY dept.department_id, dept.department_code, dept.department_name, dept.floor_location, dept.is_active, rev.collected_revenue;

-- 1D. PL/pgSQL FUNCTIONS & CURSORS

-- ============================================================================
-- CityCare Hospital Management System - PL/pgSQL Functions & Cursors
-- ============================================================================

-- 1. Check Doctor Appointment Availability
-- Returns TRUE if doctor exists, is available, slot is within shift, and no active conflict exists.
CREATE OR REPLACE FUNCTION fn_check_appointment_availability(
    p_doctor_id INTEGER,
    p_appointment_date DATE,
    p_appointment_time TIME,
    p_exclude_appointment_id INTEGER DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
DECLARE
    v_doctor_available BOOLEAN;
    v_shift_start TIME;
    v_shift_end TIME;
    v_conflict_count INTEGER;
BEGIN
    SELECT is_available, shift_start, shift_end
    INTO v_doctor_available, v_shift_start, v_shift_end
    FROM doctors
    WHERE doctor_id = p_doctor_id;

    IF NOT FOUND OR v_doctor_available IS NOT TRUE THEN
        RETURN FALSE;
    END IF;

    IF p_appointment_time < v_shift_start OR p_appointment_time >= v_shift_end THEN
        RETURN FALSE;
    END IF;

    SELECT COUNT(*)
    INTO v_conflict_count
    FROM appointments
    WHERE doctor_id = p_doctor_id
      AND appointment_date = p_appointment_date
      AND appointment_time = p_appointment_time
      AND status IN ('Scheduled', 'Confirmed')
      AND (p_exclude_appointment_id IS NULL OR appointment_id <> p_exclude_appointment_id);

    RETURN v_conflict_count = 0;
END;
$$;

-- 2. Calculate Bill Total from Bill Items
CREATE OR REPLACE FUNCTION fn_calculate_bill_total(p_bill_id INTEGER)
RETURNS NUMERIC(12, 2)
LANGUAGE plpgsql
AS $$
DECLARE
    v_total NUMERIC(12, 2);
BEGIN
    SELECT COALESCE(SUM(line_total), 0.00)
    INTO v_total
    FROM bill_items
    WHERE bill_id = p_bill_id;

    RETURN v_total;
END;
$$;

-- 3. Calculate Outstanding Balance for a Bill
CREATE OR REPLACE FUNCTION fn_calculate_outstanding_balance(p_bill_id INTEGER)
RETURNS NUMERIC(12, 2)
LANGUAGE plpgsql
AS $$
DECLARE
    v_total NUMERIC(12, 2);
    v_paid  NUMERIC(12, 2);
    v_status VARCHAR(20);
BEGIN
    SELECT total_amount, paid_amount, status
    INTO v_total, v_paid, v_status
    FROM bills
    WHERE bill_id = p_bill_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Bill ID % does not exist', p_bill_id;
    END IF;

    IF v_status = 'Cancelled' THEN
        RETURN 0.00;
    END IF;

    RETURN GREATEST(v_total - v_paid, 0.00);
END;
$$;

-- 4. Process Payment Function (atomic validation + insert payment)
CREATE OR REPLACE FUNCTION fn_record_bill_payment(
    p_bill_id INTEGER,
    p_amount NUMERIC(12, 2),
    p_payment_method VARCHAR(30),
    p_received_by_user_id INTEGER,
    p_notes TEXT DEFAULT NULL
)
RETURNS TABLE(
    payment_id INTEGER,
    payment_reference VARCHAR(40),
    new_paid_amount NUMERIC(12, 2),
    new_status VARCHAR(20),
    remaining_balance NUMERIC(12, 2)
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_bill bills%ROWTYPE;
    v_new_payment_id INTEGER;
    v_new_payment_ref VARCHAR(40);
BEGIN
    IF p_amount IS NULL OR p_amount <= 0 THEN
        RAISE EXCEPTION 'Payment amount must be greater than zero';
    END IF;

    SELECT * INTO v_bill
    FROM bills
    WHERE bill_id = p_bill_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Bill ID % not found', p_bill_id;
    END IF;

    IF v_bill.status = 'Cancelled' THEN
        RAISE EXCEPTION 'Cannot record payment on a cancelled bill';
    END IF;

    IF v_bill.status = 'Paid' THEN
        RAISE EXCEPTION 'This bill is already fully paid';
    END IF;

    IF v_bill.paid_amount + p_amount > v_bill.total_amount THEN
        RAISE EXCEPTION 'Payment of % exceeds remaining balance of %',
            p_amount, (v_bill.total_amount - v_bill.paid_amount);
    END IF;

    INSERT INTO payments (bill_id, received_by_user_id, amount, payment_method, notes)
    VALUES (p_bill_id, p_received_by_user_id, p_amount, p_payment_method, p_notes)
    RETURNING payments.payment_id, payments.payment_reference
    INTO v_new_payment_id, v_new_payment_ref;

    SELECT b.paid_amount, b.status, (b.total_amount - b.paid_amount)
    INTO new_paid_amount, new_status, remaining_balance
    FROM bills b
    WHERE b.bill_id = p_bill_id;

    payment_id := v_new_payment_id;
    payment_reference := v_new_payment_ref;
    RETURN NEXT;
END;
$$;

-- 5. PL/pgSQL CURSOR IMPLEMENTATION #1:
-- Explicit DECLARE / OPEN / FETCH / CLOSE cursor to scan overdue/outstanding bills
-- and compute aging buckets for the Billing & ADBMS Cursor Demonstration Report.
CREATE OR REPLACE FUNCTION fn_cursor_outstanding_bill_aging()
RETURNS TABLE(
    bill_id INTEGER,
    invoice_number VARCHAR(30),
    patient_name VARCHAR(120),
    bill_date DATE,
    due_date DATE,
    balance_due NUMERIC(12, 2),
    days_past_due INTEGER,
    aging_bucket VARCHAR(30)
)
LANGUAGE plpgsql
AS $$
DECLARE
    cur_bills CURSOR FOR
        SELECT
            b.bill_id,
            b.invoice_number,
            p.full_name,
            b.bill_date,
            b.due_date,
            (b.total_amount - b.paid_amount) AS balance_due,
            GREATEST((CURRENT_DATE - b.due_date)::INTEGER, 0) AS days_past_due
        FROM bills b
        INNER JOIN patients p ON b.patient_id = p.patient_id
        WHERE b.status IN ('Unpaid', 'Partial')
          AND (b.total_amount - b.paid_amount) > 0
        ORDER BY b.due_date ASC, b.bill_id ASC;
    rec RECORD;
BEGIN
    OPEN cur_bills;
    LOOP
        FETCH cur_bills INTO rec;
        EXIT WHEN NOT FOUND;

        bill_id        := rec.bill_id;
        invoice_number := rec.invoice_number;
        patient_name   := rec.full_name;
        bill_date      := rec.bill_date;
        due_date       := rec.due_date;
        balance_due    := rec.balance_due;
        days_past_due  := rec.days_past_due;

        IF rec.days_past_due = 0 THEN
            aging_bucket := 'Current (Not Overdue)';
        ELSIF rec.days_past_due <= 15 THEN
            aging_bucket := '1-15 Days Overdue';
        ELSIF rec.days_past_due <= 30 THEN
            aging_bucket := '16-30 Days Overdue';
        ELSE
            aging_bucket := '30+ Days Overdue';
        END IF;

        RETURN NEXT;
    END LOOP;
    CLOSE cur_bills;
END;
$$;

-- 6. PL/pgSQL CURSOR IMPLEMENTATION #2:
-- Explicit DECLARE / OPEN / FETCH / CLOSE cursor to summarize daily doctor appointment
-- workload for a given date (default CURRENT_DATE).
CREATE OR REPLACE FUNCTION fn_cursor_daily_doctor_summary(p_target_date DATE DEFAULT CURRENT_DATE)
RETURNS TABLE(
    doctor_id INTEGER,
    doctor_name VARCHAR(120),
    department_name VARCHAR(100),
    scheduled_count INTEGER,
    completed_count INTEGER,
    cancelled_count INTEGER,
    workload_label VARCHAR(30)
)
LANGUAGE plpgsql
AS $$
DECLARE
    cur_doc_appts CURSOR(c_date DATE) FOR
        SELECT
            d.doctor_id,
            d.full_name AS doctor_name,
            dept.department_name,
            COUNT(a.appointment_id) FILTER (WHERE a.status IN ('Scheduled', 'Confirmed'))::INTEGER AS scheduled_cnt,
            COUNT(a.appointment_id) FILTER (WHERE a.status = 'Completed')::INTEGER AS completed_cnt,
            COUNT(a.appointment_id) FILTER (WHERE a.status IN ('Cancelled', 'No-Show'))::INTEGER AS cancelled_cnt
        FROM doctors d
        INNER JOIN departments dept ON d.department_id = dept.department_id
        LEFT JOIN appointments a
            ON a.doctor_id = d.doctor_id
           AND a.appointment_date = c_date
        GROUP BY d.doctor_id, d.full_name, dept.department_name
        ORDER BY (COUNT(a.appointment_id) FILTER (WHERE a.status IN ('Scheduled', 'Confirmed', 'Completed'))) DESC, d.full_name;
    v_row RECORD;
    v_active_total INTEGER;
BEGIN
    OPEN cur_doc_appts(p_target_date);
    LOOP
        FETCH cur_doc_appts INTO v_row;
        EXIT WHEN NOT FOUND;

        doctor_id       := v_row.doctor_id;
        doctor_name     := v_row.doctor_name;
        department_name := v_row.department_name;
        scheduled_count := v_row.scheduled_cnt;
        completed_count := v_row.completed_cnt;
        cancelled_count := v_row.cancelled_cnt;

        v_active_total := v_row.scheduled_cnt + v_row.completed_cnt;
        IF v_active_total = 0 THEN
            workload_label := 'Idle';
        ELSIF v_active_total <= 3 THEN
            workload_label := 'Normal';
        ELSIF v_active_total <= 6 THEN
            workload_label := 'Busy';
        ELSE
            workload_label := 'High Load';
        END IF;

        RETURN NEXT;
    END LOOP;
    CLOSE cur_doc_appts;
END;
$$;

-- 1E. TRIGGERS

-- ============================================================================
-- CityCare Hospital Management System - PostgreSQL Triggers
-- ============================================================================

-- 1. Generic updated_at timestamp trigger function
CREATE OR REPLACE FUNCTION trg_fn_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION trg_fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_departments_updated_at ON departments;
CREATE TRIGGER trg_departments_updated_at
    BEFORE UPDATE ON departments
    FOR EACH ROW EXECUTE FUNCTION trg_fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_doctors_updated_at ON doctors;
CREATE TRIGGER trg_doctors_updated_at
    BEFORE UPDATE ON doctors
    FOR EACH ROW EXECUTE FUNCTION trg_fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_staff_updated_at ON staff;
CREATE TRIGGER trg_staff_updated_at
    BEFORE UPDATE ON staff
    FOR EACH ROW EXECUTE FUNCTION trg_fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_patients_updated_at ON patients;
CREATE TRIGGER trg_patients_updated_at
    BEFORE UPDATE ON patients
    FOR EACH ROW EXECUTE FUNCTION trg_fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_appointments_updated_at ON appointments;
CREATE TRIGGER trg_appointments_updated_at
    BEFORE UPDATE ON appointments
    FOR EACH ROW EXECUTE FUNCTION trg_fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_medical_records_updated_at ON medical_records;
CREATE TRIGGER trg_medical_records_updated_at
    BEFORE UPDATE ON medical_records
    FOR EACH ROW EXECUTE FUNCTION trg_fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_prescriptions_updated_at ON prescriptions;
CREATE TRIGGER trg_prescriptions_updated_at
    BEFORE UPDATE ON prescriptions
    FOR EACH ROW EXECUTE FUNCTION trg_fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_medicines_updated_at ON medicines;
CREATE TRIGGER trg_medicines_updated_at
    BEFORE UPDATE ON medicines
    FOR EACH ROW EXECUTE FUNCTION trg_fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_bills_updated_at ON bills;
CREATE TRIGGER trg_bills_updated_at
    BEFORE UPDATE ON bills
    FOR EACH ROW EXECUTE FUNCTION trg_fn_set_updated_at();

-- 2. Medicine Stock Update & Validation Trigger on inventory_transactions
-- Ensures stock never goes negative and updates medicines.stock_quantity atomically.
CREATE OR REPLACE FUNCTION trg_fn_apply_inventory_transaction()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_current_stock INTEGER;
    v_med_name VARCHAR(120);
BEGIN
    IF TG_OP = 'UPDATE' OR TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'inventory_transactions is an immutable ledger; record a reversing ADJUSTMENT entry instead of %', TG_OP;
    END IF;

    SELECT stock_quantity, medicine_name
    INTO v_current_stock, v_med_name
    FROM medicines
    WHERE medicine_id = NEW.medicine_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Medicine ID % does not exist', NEW.medicine_id;
    END IF;

    IF (v_current_stock + NEW.quantity_change) < 0 THEN
        RAISE EXCEPTION 'Insufficient stock for % (available: %, requested change: %)',
            v_med_name, v_current_stock, NEW.quantity_change;
    END IF;

    UPDATE medicines
    SET stock_quantity = stock_quantity + NEW.quantity_change
    WHERE medicine_id = NEW.medicine_id;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_inventory_apply_stock ON inventory_transactions;
CREATE TRIGGER trg_inventory_apply_stock
    BEFORE INSERT OR UPDATE OR DELETE ON inventory_transactions
    FOR EACH ROW EXECUTE FUNCTION trg_fn_apply_inventory_transaction();

-- 3. Recalculate Bill Total & Status when bill_items are inserted/updated/deleted
CREATE OR REPLACE FUNCTION trg_fn_sync_bill_from_items()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_bill_id INTEGER;
    v_new_total NUMERIC(12, 2);
    v_paid NUMERIC(12, 2);
    v_current_status VARCHAR(20);
    v_new_status VARCHAR(20);
BEGIN
    v_bill_id := COALESCE(NEW.bill_id, OLD.bill_id);

    SELECT paid_amount, status
    INTO v_paid, v_current_status
    FROM bills
    WHERE bill_id = v_bill_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    v_new_total := fn_calculate_bill_total(v_bill_id);

    IF v_paid > v_new_total THEN
        RAISE EXCEPTION 'Bill total (%) cannot be reduced below already paid amount (%)',
            v_new_total, v_paid;
    END IF;

    IF v_current_status = 'Cancelled' THEN
        v_new_status := 'Cancelled';
    ELSIF v_new_total > 0 AND v_paid >= v_new_total THEN
        v_new_status := 'Paid';
    ELSIF v_paid > 0 THEN
        v_new_status := 'Partial';
    ELSE
        v_new_status := 'Unpaid';
    END IF;

    UPDATE bills
    SET total_amount = v_new_total,
        status = v_new_status
    WHERE bill_id = v_bill_id;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_bill_items_sync ON bill_items;
CREATE TRIGGER trg_bill_items_sync
    AFTER INSERT OR UPDATE OR DELETE ON bill_items
    FOR EACH ROW EXECUTE FUNCTION trg_fn_sync_bill_from_items();

-- 4. Recalculate Bill Paid Amount & Status when payments are inserted/deleted
CREATE OR REPLACE FUNCTION trg_fn_sync_bill_from_payments()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_bill_id INTEGER;
    v_total NUMERIC(12, 2);
    v_sum_paid NUMERIC(12, 2);
    v_current_status VARCHAR(20);
    v_new_status VARCHAR(20);
BEGIN
    v_bill_id := COALESCE(NEW.bill_id, OLD.bill_id);

    SELECT total_amount, status
    INTO v_total, v_current_status
    FROM bills
    WHERE bill_id = v_bill_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    SELECT COALESCE(SUM(amount), 0.00)
    INTO v_sum_paid
    FROM payments
    WHERE bill_id = v_bill_id;

    IF v_sum_paid > v_total THEN
        RAISE EXCEPTION 'Total payments (%) cannot exceed bill total (%)',
            v_sum_paid, v_total;
    END IF;

    IF v_current_status = 'Cancelled' THEN
        v_new_status := 'Cancelled';
    ELSIF v_total > 0 AND v_sum_paid >= v_total THEN
        v_new_status := 'Paid';
    ELSIF v_sum_paid > 0 THEN
        v_new_status := 'Partial';
    ELSE
        v_new_status := 'Unpaid';
    END IF;

    UPDATE bills
    SET paid_amount = v_sum_paid,
        status = v_new_status
    WHERE bill_id = v_bill_id;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_payments_sync ON payments;
CREATE TRIGGER trg_payments_sync
    AFTER INSERT OR UPDATE OR DELETE ON payments
    FOR EACH ROW EXECUTE FUNCTION trg_fn_sync_bill_from_payments();

-- 5. Generic Audit Logging Trigger Function
-- Uses session-local app.current_user_id / app.current_username when set by Express.
CREATE OR REPLACE FUNCTION trg_fn_audit_log()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_user_id_text TEXT;
    v_user_id INTEGER;
    v_username VARCHAR(50);
    v_record_id TEXT;
    v_old JSONB;
    v_new JSONB;
BEGIN
    v_user_id_text := NULLIF(current_setting('app.current_user_id', true), '');
    IF v_user_id_text ~ '^\d+$' THEN
        v_user_id := v_user_id_text::INTEGER;
    ELSE
        v_user_id := NULL;
    END IF;

    v_username := COALESCE(NULLIF(current_setting('app.current_username', true), ''), 'system');

    IF TG_OP = 'INSERT' THEN
        v_new := to_jsonb(NEW);
        v_record_id := COALESCE(
            v_new ->> 'patient_id',
            v_new ->> 'doctor_id',
            v_new ->> 'appointment_id',
            v_new ->> 'prescription_id',
            v_new ->> 'bill_id',
            v_new ->> 'payment_id',
            v_new ->> 'transaction_id',
            v_new ->> 'medicine_id',
            v_new ->> 'record_id'
        );
        INSERT INTO audit_logs (user_id, username, action, table_name, record_id, new_values, details)
        VALUES (v_user_id, v_username, 'INSERT', TG_TABLE_NAME, v_record_id, v_new,
                TG_TABLE_NAME || ' record created');
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        v_old := to_jsonb(OLD);
        v_new := to_jsonb(NEW);
        v_record_id := COALESCE(
            v_new ->> 'patient_id',
            v_new ->> 'doctor_id',
            v_new ->> 'appointment_id',
            v_new ->> 'prescription_id',
            v_new ->> 'bill_id',
            v_new ->> 'payment_id',
            v_new ->> 'transaction_id',
            v_new ->> 'medicine_id',
            v_new ->> 'record_id'
        );
        INSERT INTO audit_logs (user_id, username, action, table_name, record_id, old_values, new_values, details)
        VALUES (v_user_id, v_username, 'UPDATE', TG_TABLE_NAME, v_record_id, v_old, v_new,
                TG_TABLE_NAME || ' record updated');
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        v_old := to_jsonb(OLD);
        v_record_id := COALESCE(
            v_old ->> 'patient_id',
            v_old ->> 'doctor_id',
            v_old ->> 'appointment_id',
            v_old ->> 'prescription_id',
            v_old ->> 'bill_id',
            v_old ->> 'payment_id',
            v_old ->> 'transaction_id',
            v_old ->> 'medicine_id',
            v_old ->> 'record_id'
        );
        INSERT INTO audit_logs (user_id, username, action, table_name, record_id, old_values, details)
        VALUES (v_user_id, v_username, 'DELETE', TG_TABLE_NAME, v_record_id, v_old,
                TG_TABLE_NAME || ' record deleted');
        RETURN OLD;
    END IF;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_patients ON patients;
CREATE TRIGGER trg_audit_patients
    AFTER INSERT OR UPDATE OR DELETE ON patients
    FOR EACH ROW EXECUTE FUNCTION trg_fn_audit_log();

DROP TRIGGER IF EXISTS trg_audit_doctors ON doctors;
CREATE TRIGGER trg_audit_doctors
    AFTER INSERT OR UPDATE OR DELETE ON doctors
    FOR EACH ROW EXECUTE FUNCTION trg_fn_audit_log();

DROP TRIGGER IF EXISTS trg_audit_appointments ON appointments;
CREATE TRIGGER trg_audit_appointments
    AFTER INSERT OR UPDATE OR DELETE ON appointments
    FOR EACH ROW EXECUTE FUNCTION trg_fn_audit_log();

DROP TRIGGER IF EXISTS trg_audit_prescriptions ON prescriptions;
CREATE TRIGGER trg_audit_prescriptions
    AFTER INSERT OR UPDATE OR DELETE ON prescriptions
    FOR EACH ROW EXECUTE FUNCTION trg_fn_audit_log();

DROP TRIGGER IF EXISTS trg_audit_bills ON bills;
CREATE TRIGGER trg_audit_bills
    AFTER INSERT OR UPDATE OR DELETE ON bills
    FOR EACH ROW EXECUTE FUNCTION trg_fn_audit_log();

DROP TRIGGER IF EXISTS trg_audit_payments ON payments;
CREATE TRIGGER trg_audit_payments
    AFTER INSERT OR UPDATE OR DELETE ON payments
    FOR EACH ROW EXECUTE FUNCTION trg_fn_audit_log();

DROP TRIGGER IF EXISTS trg_audit_inventory_tx ON inventory_transactions;
CREATE TRIGGER trg_audit_inventory_tx
    AFTER INSERT ON inventory_transactions
    FOR EACH ROW EXECUTE FUNCTION trg_fn_audit_log();

-- 1F. SEED DATA

-- ============================================================================
-- CityCare Hospital Management System - Seed Data (Idempotent)
-- Note: User accounts & password hashes are created separately via
--       `node scripts/setup-users.js` (no hardcoded passwords in SQL/source).
-- ============================================================================

BEGIN;

-- 1. ROLES
INSERT INTO roles (role_name, description) VALUES
    ('Administrator', 'Full system administration, user/staff management, reports, and audit logs'),
    ('Doctor', 'Clinical consultations, appointments, medical records, and prescriptions'),
    ('Receptionist', 'Patient registration, appointment booking, billing, and payment collection'),
    ('Pharmacist', 'Medicine catalog, stock inventory, expiry tracking, and prescription dispensing')
ON CONFLICT (role_name) DO NOTHING;

-- 2. DEPARTMENTS
INSERT INTO departments (department_code, department_name, floor_location, contact_extension, description) VALUES
    ('CARD', 'Cardiology', '2nd Floor - Wing A', '2101', 'Diagnosis and treatment of cardiovascular diseases and hypertension'),
    ('ORTH', 'Orthopedics', '3rd Floor - Wing B', '3102', 'Musculoskeletal trauma, joint replacement, and spine care'),
    ('PEDI', 'Pediatrics', '1st Floor - Wing C', '1104', 'Infant, child, and adolescent preventive and acute medicine'),
    ('DERM', 'Dermatology', '2nd Floor - Wing B', '2205', 'Clinical dermatology, allergies, and skin procedures'),
    ('GENM', 'General Medicine', '1st Floor - Wing A', '1001', 'Primary care, internal medicine, and chronic disease management'),
    ('PHAR', 'Central Pharmacy', 'Ground Floor - Lobby', '0108', 'Inpatient and outpatient medication dispensing and inventory')
ON CONFLICT (department_code) DO NOTHING;

-- 3. DOCTORS
INSERT INTO doctors (
    doctor_code, department_id, full_name, specialization, qualification,
    license_number, phone, email, consultation_fee, available_days, shift_start, shift_end, is_available
)
SELECT v.doctor_code, d.department_id, v.full_name, v.specialization, v.qualification,
       v.license_number, v.phone, v.email, v.consultation_fee, v.available_days, v.shift_start::TIME, v.shift_end::TIME, v.is_available
FROM (VALUES
    ('DOC-001', 'CARD', 'Dr. Ahmed Raza', 'Interventional Cardiology', 'MBBS, FCPS (Cardiology)', 'PMC-44102', '0300-5510101', 'ahmed.raza@citycare.pk', 2500.00, 'Mon-Fri', '09:00', '16:00', TRUE),
    ('DOC-002', 'ORTH', 'Dr. Sara Khan', 'Orthopedic Surgery', 'MBBS, MS (Orthopedics)', 'PMC-48219', '0301-5510102', 'sara.khan@citycare.pk', 2000.00, 'Mon-Sat', '10:00', '17:00', TRUE),
    ('DOC-003', 'PEDI', 'Dr. Bilal Mahmood', 'Pediatric Medicine', 'MBBS, DCH, FCPS (Pediatrics)', 'PMC-51904', '0302-5510103', 'bilal.mahmood@citycare.pk', 1800.00, 'Mon-Fri', '08:30', '15:30', TRUE),
    ('DOC-004', 'DERM', 'Dr. Hina Tariq', 'Clinical Dermatology', 'MBBS, MCPS (Dermatology)', 'PMC-55812', '0303-5510104', 'hina.tariq@citycare.pk', 1800.00, 'Tue-Sat', '11:00', '18:00', TRUE),
    ('DOC-005', 'GENM', 'Dr. Kamran Siddiqui', 'Internal Medicine', 'MBBS, FCPS (Medicine)', 'PMC-41277', '0304-5510105', 'kamran.siddiqui@citycare.pk', 1500.00, 'Mon-Sat', '09:00', '17:00', TRUE)
) AS v(doctor_code, dept_code, full_name, specialization, qualification, license_number, phone, email, consultation_fee, available_days, shift_start, shift_end, is_available)
JOIN departments d ON d.department_code = v.dept_code
ON CONFLICT (doctor_code) DO NOTHING;

-- 4. STAFF
INSERT INTO staff (
    staff_code, department_id, full_name, job_title, employment_type, phone, email, hire_date, salary, status
)
SELECT v.staff_code, d.department_id, v.full_name, v.job_title, v.employment_type, v.phone, v.email, v.hire_date::DATE, v.salary, v.status
FROM (VALUES
    ('STF-001', 'GENM', 'Nadia Farooq', 'Senior Front Desk Receptionist', 'Full-Time', '0311-4001001', 'nadia.farooq@citycare.pk', '2024-03-15', 55000.00, 'Active'),
    ('STF-002', 'PHAR', 'Zainab Qureshi', 'Chief Clinical Pharmacist', 'Full-Time', '0312-4001002', 'zainab.qureshi@citycare.pk', '2023-11-01', 85000.00, 'Active'),
    ('STF-003', 'CARD', 'Imran Abbas', 'Cardiac Ward Nurse', 'Full-Time', '0313-4001003', 'imran.abbas@citycare.pk', '2024-06-10', 62000.00, 'Active'),
    ('STF-004', 'ORTH', 'Saima Javed', 'Radiology & Ortho Technician', 'Full-Time', '0314-4001004', 'saima.javed@citycare.pk', '2025-01-20', 58000.00, 'Active'),
    ('STF-005', 'PEDI', 'Farhan Ali', 'Pediatric Triage Coordinator', 'Part-Time', '0315-4001005', 'farhan.ali@citycare.pk', '2025-05-05', 42000.00, 'Active')
) AS v(staff_code, dept_code, full_name, job_title, employment_type, phone, email, hire_date, salary, status)
JOIN departments d ON d.department_code = v.dept_code
ON CONFLICT (staff_code) DO NOTHING;

-- 5. PATIENTS (only insert if table is currently empty to preserve idempotency)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM patients) THEN
        INSERT INTO patients (
            patient_code, full_name, date_of_birth, gender, blood_group, phone, email, address, emergency_contact_name, emergency_contact_phone, allergies
        ) VALUES
            ('PAT-2026-0001', 'Ali Khan', '1986-04-12', 'Male', 'B+', '0300-1234567', 'ali.khan@example.com', 'House 14, Block C, Model Town, Lahore', 'Fatima Khan', '0300-7654321', 'Penicillin'),
            ('PAT-2026-0002', 'Ayesha Noor', '1993-09-23', 'Female', 'A+', '0321-2345678', 'ayesha.noor@example.com', 'Flat 8B, Gulshan-e-Iqbal, Karachi', 'Tariq Noor', '0321-8765432', 'None reported'),
            ('PAT-2026-0003', 'Usman Raza', '2016-07-08', 'Male', 'O+', '0333-3456789', NULL, 'Street 5, Sector F-10, Islamabad', 'Salman Raza', '0333-9876543', 'Peanuts'),
            ('PAT-2026-0004', 'Sana Iqbal', '1990-11-19', 'Female', 'AB+', '0345-4567890', 'sana.iqbal@example.com', 'House 22, Satellite Town, Rawalpindi', 'Javed Iqbal', '0345-0987654', 'Sulfa drugs'),
            ('PAT-2026-0005', 'Hamza Tariq', '1978-02-28', 'Male', 'O-', '0301-5678901', 'hamza.tariq@example.com', 'Phase 4, DHA, Lahore', 'Amina Tariq', '0301-1098765', 'Aspirin'),
            ('PAT-2026-0006', 'Mariam Zahid', '1999-06-14', 'Female', 'B-', '0312-6789012', 'mariam.zahid@example.com', 'Gulberg III, Lahore', 'Zahid Hussain', '0312-2109876', 'None reported'),
            ('PAT-2026-0007', 'Faisal Mehmood', '1969-12-03', 'Male', 'A-', '0322-7890123', 'faisal.mehmood@example.com', 'Askari XI, Rawalpindi', 'Nusrat Faisal', '0322-3210987', 'Latex');
    END IF;
END $$;

-- 6. MEDICINES & INITIAL INVENTORY TRANSACTIONS
DO $$
DECLARE
    m_amox INTEGER;
    m_ator INTEGER;
    m_para INTEGER;
    m_metf INTEGER;
    m_omep INTEGER;
    m_ceti INTEGER;
    m_amlod INTEGER;
    m_azith INTEGER;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM medicines) THEN
        INSERT INTO medicines (medicine_code, medicine_name, category, manufacturer, unit, unit_price, stock_quantity, reorder_level, expiry_date)
        VALUES ('MED-0001', 'Amoxicillin 500mg', 'Antibiotic', 'GSK Pharma', 'Capsule', 35.00, 0, 30, (CURRENT_DATE + INTERVAL '365 days')::DATE)
        RETURNING medicine_id INTO m_amox;

        INSERT INTO medicines (medicine_code, medicine_name, category, manufacturer, unit, unit_price, stock_quantity, reorder_level, expiry_date)
        VALUES ('MED-0002', 'Atorvastatin 20mg', 'Cardiovascular', 'Getz Pharma', 'Tablet', 48.00, 0, 25, (CURRENT_DATE + INTERVAL '420 days')::DATE)
        RETURNING medicine_id INTO m_ator;

        INSERT INTO medicines (medicine_code, medicine_name, category, manufacturer, unit, unit_price, stock_quantity, reorder_level, expiry_date)
        VALUES ('MED-0003', 'Paracetamol 500mg', 'Analgesic', 'Sami Pharmaceuticals', 'Tablet', 10.00, 0, 50, (CURRENT_DATE + INTERVAL '540 days')::DATE)
        RETURNING medicine_id INTO m_para;

        INSERT INTO medicines (medicine_code, medicine_name, category, manufacturer, unit, unit_price, stock_quantity, reorder_level, expiry_date)
        VALUES ('MED-0004', 'Metformin 500mg', 'Antidiabetic', 'Martin Dow', 'Tablet', 22.00, 0, 30, (CURRENT_DATE + INTERVAL '300 days')::DATE)
        RETURNING medicine_id INTO m_metf;

        INSERT INTO medicines (medicine_code, medicine_name, category, manufacturer, unit, unit_price, stock_quantity, reorder_level, expiry_date)
        VALUES ('MED-0005', 'Omeprazole 20mg', 'Gastrointestinal', 'Hilton Pharma', 'Capsule', 28.00, 0, 25, (CURRENT_DATE + INTERVAL '45 days')::DATE)
        RETURNING medicine_id INTO m_omep;

        INSERT INTO medicines (medicine_code, medicine_name, category, manufacturer, unit, unit_price, stock_quantity, reorder_level, expiry_date)
        VALUES ('MED-0006', 'Cetirizine 10mg', 'Antihistamine', 'AGP Limited', 'Tablet', 18.00, 0, 20, (CURRENT_DATE + INTERVAL '400 days')::DATE)
        RETURNING medicine_id INTO m_ceti;

        INSERT INTO medicines (medicine_code, medicine_name, category, manufacturer, unit, unit_price, stock_quantity, reorder_level, expiry_date)
        VALUES ('MED-0007', 'Amlodipine 5mg', 'Cardiovascular', 'Pfizer', 'Tablet', 30.00, 0, 25, (CURRENT_DATE + INTERVAL '480 days')::DATE)
        RETURNING medicine_id INTO m_amlod;

        INSERT INTO medicines (medicine_code, medicine_name, category, manufacturer, unit, unit_price, stock_quantity, reorder_level, expiry_date)
        VALUES ('MED-0008', 'Azithromycin 250mg', 'Antibiotic', 'Searle', 'Tablet', 65.00, 0, 20, (CURRENT_DATE + INTERVAL '250 days')::DATE)
        RETURNING medicine_id INTO m_azith;

        -- Stock added exclusively via inventory_transactions (trigger updates medicines.stock_quantity)
        INSERT INTO inventory_transactions (medicine_id, transaction_type, quantity_change, reference_note) VALUES
            (m_amox,  'RESTOCK', 140, 'Initial pharmacy opening stock'),
            (m_ator,  'RESTOCK', 90,  'Initial pharmacy opening stock'),
            (m_para,  'RESTOCK', 320, 'Initial pharmacy opening stock'),
            (m_metf,  'RESTOCK', 18,  'Initial pharmacy opening stock (low stock test)'),
            (m_omep,  'RESTOCK', 14,  'Initial pharmacy opening stock (low stock & expiring soon)'),
            (m_ceti,  'RESTOCK', 110, 'Initial pharmacy opening stock'),
            (m_amlod, 'RESTOCK', 85,  'Initial pharmacy opening stock'),
            (m_azith, 'RESTOCK', 12,  'Initial pharmacy opening stock (low stock alert)');
    END IF;
END $$;

-- 7. APPOINTMENTS, MEDICAL RECORDS, PRESCRIPTIONS, BILLS & PAYMENTS
DO $$
DECLARE
    p1 INTEGER; p2 INTEGER; p3 INTEGER; p4 INTEGER; p5 INTEGER; p6 INTEGER; p7 INTEGER;
    d1 INTEGER; d2 INTEGER; d3 INTEGER; d4 INTEGER; d5 INTEGER;
    a1 INTEGER; a2 INTEGER; a3 INTEGER; a4 INTEGER; a5 INTEGER; a6 INTEGER; a7 INTEGER; a8 INTEGER;
    mr1 INTEGER; mr2 INTEGER; mr3 INTEGER; mr4 INTEGER;
    rx1 INTEGER; rx2 INTEGER; rx3 INTEGER;
    m_amlod INTEGER; m_ator INTEGER; m_para INTEGER; m_amox INTEGER; m_ceti INTEGER;
    b1 INTEGER; b2 INTEGER; b3 INTEGER; b4 INTEGER;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM appointments) THEN
        SELECT patient_id INTO p1 FROM patients WHERE patient_code = 'PAT-2026-0001';
        SELECT patient_id INTO p2 FROM patients WHERE patient_code = 'PAT-2026-0002';
        SELECT patient_id INTO p3 FROM patients WHERE patient_code = 'PAT-2026-0003';
        SELECT patient_id INTO p4 FROM patients WHERE patient_code = 'PAT-2026-0004';
        SELECT patient_id INTO p5 FROM patients WHERE patient_code = 'PAT-2026-0005';
        SELECT patient_id INTO p6 FROM patients WHERE patient_code = 'PAT-2026-0006';
        SELECT patient_id INTO p7 FROM patients WHERE patient_code = 'PAT-2026-0007';

        SELECT doctor_id INTO d1 FROM doctors WHERE doctor_code = 'DOC-001';
        SELECT doctor_id INTO d2 FROM doctors WHERE doctor_code = 'DOC-002';
        SELECT doctor_id INTO d3 FROM doctors WHERE doctor_code = 'DOC-003';
        SELECT doctor_id INTO d4 FROM doctors WHERE doctor_code = 'DOC-004';
        SELECT doctor_id INTO d5 FROM doctors WHERE doctor_code = 'DOC-005';

        SELECT medicine_id INTO m_amlod FROM medicines WHERE medicine_code = 'MED-0007';
        SELECT medicine_id INTO m_ator  FROM medicines WHERE medicine_code = 'MED-0002';
        SELECT medicine_id INTO m_para  FROM medicines WHERE medicine_code = 'MED-0003';
        SELECT medicine_id INTO m_amox  FROM medicines WHERE medicine_code = 'MED-0001';
        SELECT medicine_id INTO m_ceti  FROM medicines WHERE medicine_code = 'MED-0006';

        -- Past completed & cancelled appointments across recent months for reports
        INSERT INTO appointments (appointment_code, patient_id, doctor_id, appointment_date, appointment_time, reason, status, notes)
        VALUES ('APT-2026-0001', p2, d2, (CURRENT_DATE - INTERVAL '35 days')::DATE, '11:00:00', 'Knee ligament strain evaluation', 'Completed', 'Physiotherapy advised')
        RETURNING appointment_id INTO a1;

        INSERT INTO appointments (appointment_code, patient_id, doctor_id, appointment_date, appointment_time, reason, status, notes)
        VALUES ('APT-2026-0002', p3, d3, (CURRENT_DATE - INTERVAL '18 days')::DATE, '12:30:00', 'Seasonal fever and sore throat', 'Completed', 'Responded well to treatment')
        RETURNING appointment_id INTO a2;

        INSERT INTO appointments (appointment_code, patient_id, doctor_id, appointment_date, appointment_time, reason, status, notes)
        VALUES ('APT-2026-0003', p4, d4, (CURRENT_DATE - INTERVAL '10 days')::DATE, '14:00:00', 'Skin rash follow-up', 'Cancelled', 'Patient requested cancellation')
        RETURNING appointment_id INTO a3;

        INSERT INTO appointments (appointment_code, patient_id, doctor_id, appointment_date, appointment_time, reason, status, notes)
        VALUES ('APT-2026-0004', p5, d1, (CURRENT_DATE - INTERVAL '3 days')::DATE, '10:30:00', 'Elevated blood pressure & chest tightness', 'Completed', 'ECG normal, started antihypertensive therapy')
        RETURNING appointment_id INTO a4;

        INSERT INTO appointments (appointment_code, patient_id, doctor_id, appointment_date, appointment_time, reason, status, notes)
        VALUES ('APT-2026-0005', p7, d5, (CURRENT_DATE - INTERVAL '1 day')::DATE, '11:30:00', 'Routine diabetes & lipid checkup', 'Completed', 'HbA1c ordered')
        RETURNING appointment_id INTO a5;

        -- Today's appointments (for Dashboard "Today's Appointments" & "Pending Appointments")
        INSERT INTO appointments (appointment_code, patient_id, doctor_id, appointment_date, appointment_time, reason, status, notes)
        VALUES ('APT-2026-0006', p1, d1, CURRENT_DATE, '10:00:00', 'Hypertension review and ECG consultation', 'Scheduled', 'Morning slot')
        RETURNING appointment_id INTO a6;

        INSERT INTO appointments (appointment_code, patient_id, doctor_id, appointment_date, appointment_time, reason, status, notes)
        VALUES ('APT-2026-0007', p6, d4, CURRENT_DATE, '12:00:00', 'Allergic dermatitis checkup', 'Confirmed', 'Patient arrived at reception')
        RETURNING appointment_id INTO a7;

        INSERT INTO appointments (appointment_code, patient_id, doctor_id, appointment_date, appointment_time, reason, status, notes)
        VALUES ('APT-2026-0008', p3, d3, (CURRENT_DATE + INTERVAL '2 days')::DATE, '10:00:00', 'Pediatric immunization follow-up', 'Scheduled', 'Upcoming visit')
        RETURNING appointment_id INTO a8;

        -- Medical Records
        INSERT INTO medical_records (patient_id, doctor_id, appointment_id, visit_date, symptoms, diagnosis, treatment_notes, follow_up_date)
        VALUES (p2, d2, a1, (CURRENT_DATE - INTERVAL '35 days')::DATE, 'Right knee swelling after mild sprain', 'Mild Medial Collateral Ligament Strain', 'Rest, ice compression, knee brace for 2 weeks, analgesic as needed.', (CURRENT_DATE - INTERVAL '14 days')::DATE)
        RETURNING record_id INTO mr1;

        INSERT INTO medical_records (patient_id, doctor_id, appointment_id, visit_date, symptoms, diagnosis, treatment_notes, follow_up_date)
        VALUES (p3, d3, a2, (CURRENT_DATE - INTERVAL '18 days')::DATE, 'Fever 101F, throat congestion for 2 days', 'Acute Upper Respiratory Tract Infection', 'Hydration, antipyretic, 5-day oral antibiotic course.', (CURRENT_DATE - INTERVAL '11 days')::DATE)
        RETURNING record_id INTO mr2;

        INSERT INTO medical_records (patient_id, doctor_id, appointment_id, visit_date, symptoms, diagnosis, treatment_notes, follow_up_date)
        VALUES (p5, d1, a4, (CURRENT_DATE - INTERVAL '3 days')::DATE, 'Morning headache, BP 154/96 mmHg', 'Essential Hypertension', 'Low-sodium diet, daily BP monitoring, Amlodipine 5mg OD and Atorvastatin 20mg HS.', (CURRENT_DATE + INTERVAL '14 days')::DATE)
        RETURNING record_id INTO mr3;

        INSERT INTO medical_records (patient_id, doctor_id, appointment_id, visit_date, symptoms, diagnosis, treatment_notes, follow_up_date)
        VALUES (p7, d5, a5, (CURRENT_DATE - INTERVAL '1 day')::DATE, 'Fatigue and elevated fasting glucose', 'Type 2 Diabetes Mellitus', 'Continue Metformin, repeat fasting lipid and HbA1c panel in 4 weeks.', (CURRENT_DATE + INTERVAL '28 days')::DATE)
        RETURNING record_id INTO mr4;

        -- Prescriptions & Items
        INSERT INTO prescriptions (prescription_code, patient_id, doctor_id, medical_record_id, prescribed_date, notes, status)
        VALUES ('RX-2026-0001', p2, d2, mr1, (CURRENT_DATE - INTERVAL '35 days')::DATE, 'Take after meals for pain relief', 'Dispensed')
        RETURNING prescription_id INTO rx1;

        INSERT INTO prescription_items (prescription_id, medicine_id, dosage, frequency, duration_days, quantity, instructions)
        VALUES (rx1, m_para, '500mg', 'Twice daily', 5, 10, 'Take with water after meals');

        INSERT INTO prescriptions (prescription_code, patient_id, doctor_id, medical_record_id, prescribed_date, notes, status)
        VALUES ('RX-2026-0002', p5, d1, mr3, (CURRENT_DATE - INTERVAL '3 days')::DATE, 'Cardiac & BP maintenance regimen', 'Dispensed')
        RETURNING prescription_id INTO rx2;

        INSERT INTO prescription_items (prescription_id, medicine_id, dosage, frequency, duration_days, quantity, instructions) VALUES
            (rx2, m_amlod, '5mg', 'Once daily (morning)', 30, 30, 'Monitor blood pressure daily'),
            (rx2, m_ator,  '20mg', 'Once daily (bedtime)', 30, 30, 'Avoid grapefruit');

        INSERT INTO prescriptions (prescription_code, patient_id, doctor_id, medical_record_id, prescribed_date, notes, status)
        VALUES ('RX-2026-0003', p7, d5, mr4, (CURRENT_DATE - INTERVAL '1 day')::DATE, 'Pending pharmacy pickup', 'Pending')
        RETURNING prescription_id INTO rx3;

        INSERT INTO prescription_items (prescription_id, medicine_id, dosage, frequency, duration_days, quantity, instructions)
        VALUES (rx3, m_ceti, '10mg', 'Once nightly', 10, 10, 'May cause mild drowsiness');

        -- Dispense stock movements for dispensed prescriptions
        INSERT INTO inventory_transactions (medicine_id, prescription_id, transaction_type, quantity_change, reference_note) VALUES
            (m_para,  rx1, 'DISPENSE', -10, 'Dispensed for RX-2026-0001'),
            (m_amlod, rx2, 'DISPENSE', -30, 'Dispensed for RX-2026-0002'),
            (m_ator,  rx2, 'DISPENSE', -30, 'Dispensed for RX-2026-0002');

        -- Bills, Bill Items & Payments (triggers calculate totals & payment status automatically!)
        -- Bill 1: Paid in full
        INSERT INTO bills (invoice_number, patient_id, appointment_id, bill_date, due_date, notes)
        VALUES ('INV-2026-0001', p2, a1, (CURRENT_DATE - INTERVAL '35 days')::DATE, (CURRENT_DATE - INTERVAL '21 days')::DATE, 'Orthopedic consultation + pharmacy')
        RETURNING bill_id INTO b1;
        INSERT INTO bill_items (bill_id, item_type, description, quantity, unit_price) VALUES
            (b1, 'Consultation', 'Dr. Sara Khan - Orthopedic Consultation', 1, 2000.00),
            (b1, 'Medicine', 'Paracetamol 500mg (10 Tablets)', 10, 10.00);
        INSERT INTO payments (payment_reference, bill_id, amount, payment_method, payment_date, notes)
        VALUES ('PAY-2026-00001', b1, 2100.00, 'Cash', (CURRENT_DATE - INTERVAL '35 days'), 'Paid at discharge');

        -- Bill 2: Paid in full
        INSERT INTO bills (invoice_number, patient_id, appointment_id, bill_date, due_date, notes)
        VALUES ('INV-2026-0002', p3, a2, (CURRENT_DATE - INTERVAL '18 days')::DATE, (CURRENT_DATE - INTERVAL '4 days')::DATE, 'Pediatric consultation & lab')
        RETURNING bill_id INTO b2;
        INSERT INTO bill_items (bill_id, item_type, description, quantity, unit_price) VALUES
            (b2, 'Consultation', 'Dr. Bilal Mahmood - Pediatric Consultation', 1, 1800.00),
            (b2, 'Lab', 'Complete Blood Count (CBC)', 1, 900.00);
        INSERT INTO payments (payment_reference, bill_id, amount, payment_method, payment_date, notes)
        VALUES ('PAY-2026-00002', b2, 2700.00, 'Card', (CURRENT_DATE - INTERVAL '18 days'), 'Settled via debit card');

        -- Bill 3: Partial payment (Overdue for cursor aging demo!)
        INSERT INTO bills (invoice_number, patient_id, appointment_id, bill_date, due_date, notes)
        VALUES ('INV-2026-0003', p5, a4, (CURRENT_DATE - INTERVAL '20 days')::DATE, (CURRENT_DATE - INTERVAL '6 days')::DATE, 'Cardiology consult, ECG & cardiac meds')
        RETURNING bill_id INTO b3;
        INSERT INTO bill_items (bill_id, item_type, description, quantity, unit_price) VALUES
            (b3, 'Consultation', 'Dr. Ahmed Raza - Cardiology Consultation', 1, 2500.00),
            (b3, 'Procedure', '12-Lead ECG Evaluation', 1, 1500.00),
            (b3, 'Medicine', 'Cardiac Maintenance Medications', 1, 2340.00);
        INSERT INTO payments (payment_reference, bill_id, amount, payment_method, payment_date, notes)
        VALUES ('PAY-2026-00003', b3, 3000.00, 'Bank Transfer', (CURRENT_DATE - INTERVAL '19 days'), 'Initial deposit received');

        -- Bill 4: Unpaid
        INSERT INTO bills (invoice_number, patient_id, appointment_id, bill_date, due_date, notes)
        VALUES ('INV-2026-0004', p1, a6, CURRENT_DATE, (CURRENT_DATE + INTERVAL '14 days')::DATE, 'Cardiology visit invoice')
        RETURNING bill_id INTO b4;
        INSERT INTO bill_items (bill_id, item_type, description, quantity, unit_price) VALUES
            (b4, 'Consultation', 'Dr. Ahmed Raza - Cardiology Consultation', 1, 2500.00);
    END IF;
END $$;

-- Keep doctor_code_seq / staff_code_seq synced past any existing numeric codes
SELECT setval(
    'doctor_code_seq',
    GREATEST(
        COALESCE((SELECT MAX(NULLIF(regexp_replace(doctor_code, '^DOC-', ''), '')::INT) FROM doctors WHERE doctor_code ~ '^DOC-[0-9]+$'), 5),
        5
    ),
    TRUE
);
SELECT setval(
    'staff_code_seq',
    GREATEST(
        COALESCE((SELECT MAX(NULLIF(regexp_replace(staff_code, '^STF-', ''), '')::INT) FROM staff WHERE staff_code ~ '^STF-[0-9]+$'), 5),
        5
    ),
    TRUE
);

COMMIT;

-- ====== END OF EXECUTABLE INITIALIZATION ======

-- ============================================================================
-- PART 2: DEMONSTRATION & VERIFICATION QUERIES (FOR VIVA & MANUAL TESTING)
-- Note: Backend/scripts/init-db.js stops at the marker above so Part 2 queries
--       and rollback demos are NOT automatically executed during setup.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 2A. JOINS (INNER JOIN, LEFT JOIN, RIGHT JOIN, MULTI-TABLE JOINS)
-- ----------------------------------------------------------------------------

-- Multi-table INNER JOIN + LEFT JOIN:
-- Links appointments, patients, doctors, departments, and optional bills.
SELECT
    a.appointment_code,
    a.appointment_date,
    a.status AS appointment_status,
    p.patient_code,
    p.full_name AS patient_name,
    d.full_name AS doctor_name,
    dept.department_name,
    COALESCE(b.invoice_number, 'Not Billed') AS invoice_number,
    COALESCE(b.total_amount, 0.00) AS bill_total
FROM appointments a
INNER JOIN patients p ON a.patient_id = p.patient_id
INNER JOIN doctors d ON a.doctor_id = d.doctor_id
INNER JOIN departments dept ON d.department_id = dept.department_id
LEFT JOIN bills b ON b.appointment_id = a.appointment_id
ORDER BY a.appointment_date DESC, a.appointment_time DESC;

-- RIGHT JOIN:
-- Displays all departments even if they currently have zero appointments (e.g., Central Pharmacy).
SELECT
    dept.department_code,
    dept.department_name,
    COUNT(a.appointment_id) AS total_appointments,
    COUNT(a.appointment_id) FILTER (WHERE a.status = 'Completed') AS completed_appointments
FROM appointments a
INNER JOIN doctors d ON a.doctor_id = d.doctor_id
RIGHT JOIN departments dept ON d.department_id = dept.department_id
GROUP BY dept.department_id, dept.department_code, dept.department_name
ORDER BY total_appointments DESC, dept.department_name;

-- ----------------------------------------------------------------------------
-- 2B. SUBQUERIES (CORRELATED & SCALAR SUBQUERIES)
-- ----------------------------------------------------------------------------

-- Patients whose total billed amount meets or exceeds the hospital average per patient.
SELECT
    p.patient_id,
    p.patient_code,
    p.full_name,
    (
        SELECT COALESCE(SUM(b.total_amount), 0.00)
        FROM bills b
        WHERE b.patient_id = p.patient_id AND b.status <> 'Cancelled'
    ) AS total_billed,
    (
        SELECT COUNT(*)
        FROM appointments a
        WHERE a.patient_id = p.patient_id
    ) AS visit_count
FROM patients p
WHERE (
    SELECT COALESCE(SUM(b.total_amount), 0.00)
    FROM bills b
    WHERE b.patient_id = p.patient_id AND b.status <> 'Cancelled'
) >= (
    SELECT COALESCE(AVG(patient_total), 0.00)
    FROM (
        SELECT SUM(total_amount) AS patient_total
        FROM bills
        WHERE status <> 'Cancelled'
        GROUP BY patient_id
    ) sub
)
ORDER BY total_billed DESC;

-- ----------------------------------------------------------------------------
-- 2C. VIEWS & PL/pgSQL FUNCTIONS
-- ----------------------------------------------------------------------------
SELECT * FROM vw_patient_appointment_history ORDER BY appointment_date DESC LIMIT 10;
SELECT * FROM vw_doctor_schedules WHERE appointment_id IS NOT NULL ORDER BY appointment_date DESC LIMIT 10;
SELECT * FROM vw_outstanding_bills ORDER BY balance_due DESC;
SELECT * FROM vw_pharmacy_stock_status ORDER BY stock_quantity ASC;
SELECT * FROM vw_department_statistics ORDER BY department_name;

SELECT fn_check_appointment_availability(1, CURRENT_DATE, '10:00:00', NULL) AS slot_free;
SELECT fn_calculate_bill_total(1) AS bill_1_total;
SELECT fn_calculate_outstanding_balance(3) AS bill_3_balance;

-- ----------------------------------------------------------------------------
-- 2D. PL/pgSQL CURSORS (DECLARE / OPEN / FETCH / CLOSE)
-- ----------------------------------------------------------------------------
SELECT * FROM fn_cursor_outstanding_bill_aging();
SELECT * FROM fn_cursor_daily_doctor_summary(CURRENT_DATE);

-- ----------------------------------------------------------------------------
-- 2E. TRANSACTIONS & ACID (BEGIN / SAVEPOINT / ROLLBACK / COMMIT)
-- ----------------------------------------------------------------------------

-- Demonstration 1: Atomic Pharmacy Restock + Rollback of Invalid Negative Stock
BEGIN;
    -- Valid temporary restock of medicine_id = 1 (+5 units)
    INSERT INTO inventory_transactions (medicine_id, transaction_type, quantity_change, reference_note)
    VALUES (1, 'RESTOCK', 5, 'ACID transaction demonstration');

    -- Attempting an invalid deduction of 999,999 units raises an exception from trg_inventory_apply_stock:
    -- INSERT INTO inventory_transactions (medicine_id, transaction_type, quantity_change, reference_note)
    -- VALUES (1, 'DISPENSE', -999999, 'Simulated failure');

    -- Rolling back restores stock_quantity to its exact state before BEGIN (Atomicity):
ROLLBACK;

-- Demonstration 2: Atomic Bill & Payment Rollback Demonstration
BEGIN;
    INSERT INTO bills (patient_id, bill_date, due_date, notes)
    VALUES (1, CURRENT_DATE, CURRENT_DATE + 14, 'Temporary ACID demo bill');

    INSERT INTO bill_items (bill_id, item_type, description, quantity, unit_price)
    VALUES (currval('bills_bill_id_seq'), 'Consultation', 'ACID Demo Consultation', 1, 1500.00);

    -- Verify trigger updated total_amount = 1500.00 inside transaction:
    SELECT invoice_number, total_amount, paid_amount, status
    FROM bills
    WHERE bill_id = currval('bills_bill_id_seq');
ROLLBACK;

-- ----------------------------------------------------------------------------
-- 2F. QUERY OPTIMIZATION (EXPLAIN ANALYZE)
-- ----------------------------------------------------------------------------
EXPLAIN ANALYZE
SELECT a.appointment_code, a.appointment_date, a.appointment_time, p.full_name
FROM appointments a
INNER JOIN patients p ON a.patient_id = p.patient_id
WHERE a.appointment_date = CURRENT_DATE
  AND a.status IN ('Scheduled', 'Confirmed')
ORDER BY a.appointment_time;

EXPLAIN ANALYZE
SELECT medicine_id, medicine_name, stock_quantity, reorder_level
FROM medicines
WHERE LOWER(medicine_name) LIKE 'amox%';

EXPLAIN ANALYZE
SELECT bill_id, invoice_number, total_amount, paid_amount
FROM bills
WHERE status IN ('Unpaid', 'Partial')
ORDER BY due_date ASC;
