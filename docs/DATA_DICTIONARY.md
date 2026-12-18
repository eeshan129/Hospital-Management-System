# Data Dictionary — CityCare Hospital Management System (Neon PostgreSQL)

Complete specification of all **17 relational tables** defined in `database/schema.sql`.

---

## 1. `roles`
Stores the four authorized RBAC roles.

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `role_id` | `SERIAL` | `PRIMARY KEY` | Surrogate role identifier |
| `role_name` | `VARCHAR(30)` | `NOT NULL`, `UNIQUE`, `CHECK (role_name IN ('Administrator','Doctor','Receptionist','Pharmacist'))` | Role name enforced by CHECK constraint |
| `description` | `TEXT` | `NOT NULL` | Summary of role privileges |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Record creation timestamp |

---

## 2. `users`
Stores authenticated system accounts with bcrypt password hashes.

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `user_id` | `SERIAL` | `PRIMARY KEY` | Surrogate user identifier |
| `username` | `VARCHAR(50)` | `NOT NULL`, `UNIQUE` | Unique login username |
| `email` | `VARCHAR(120)` | `NOT NULL`, `UNIQUE` | Unique login email address |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | Bcrypt hash (cost 12); plain passwords never stored |
| `full_name` | `VARCHAR(120)` | `NOT NULL` | Display name of user |
| `role_id` | `INTEGER` | `NOT NULL`, `FK -> roles(role_id) ON UPDATE CASCADE ON DELETE RESTRICT` | Assigned role |
| `is_active` | `BOOLEAN` | `NOT NULL`, `DEFAULT TRUE` | Account active/disabled flag |
| `last_login_at` | `TIMESTAMPTZ` | `NULL` | Most recent login timestamp |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Updated automatically by `trg_users_updated_at` |

---

## 3. `departments`
Hospital clinical and operational departments.

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `department_id` | `SERIAL` | `PRIMARY KEY` | Surrogate department identifier |
| `department_code` | `VARCHAR(20)` | `NOT NULL`, `UNIQUE` | Short uppercase code (e.g., `CARD`) |
| `department_name` | `VARCHAR(100)` | `NOT NULL`, `UNIQUE` | Official department name |
| `floor_location` | `VARCHAR(60)` | `NOT NULL` | Physical hospital wing/floor |
| `contact_extension` | `VARCHAR(20)` | `NULL` | Internal telephone extension |
| `description` | `TEXT` | `NULL` | Clinical scope description |
| `is_active` | `BOOLEAN` | `NOT NULL`, `DEFAULT TRUE` | Operational status flag |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Trigger-maintained update timestamp |

---

## 4. `doctors`
Specialist physicians assigned to departments and shift windows.

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `doctor_id` | `SERIAL` | `PRIMARY KEY` | Surrogate doctor identifier |
| `doctor_code` | `VARCHAR(20)` | `NOT NULL`, `UNIQUE` | Formatted doctor code (e.g., `DOC-001`) |
| `user_id` | `INTEGER` | `UNIQUE`, `FK -> users(user_id) ON UPDATE CASCADE ON DELETE SET NULL` | Optional linked login account |
| `department_id` | `INTEGER` | `NOT NULL`, `FK -> departments(department_id) ON UPDATE CASCADE ON DELETE RESTRICT` | Assigned department |
| `full_name` | `VARCHAR(120)` | `NOT NULL` | Doctor's full name |
| `specialization` | `VARCHAR(100)` | `NOT NULL` | Medical specialty |
| `qualification` | `VARCHAR(120)` | `NOT NULL` | Degrees/certifications |
| `license_number` | `VARCHAR(60)` | `NOT NULL`, `UNIQUE` | Medical council registration number |
| `phone` | `VARCHAR(30)` | `NOT NULL` | Contact phone |
| `email` | `VARCHAR(120)` | `NOT NULL`, `UNIQUE` | Official email |
| `consultation_fee` | `NUMERIC(10,2)` | `NOT NULL`, `DEFAULT 1500.00`, `CHECK (consultation_fee >= 0)` | Standard consultation charge |
| `available_days` | `VARCHAR(100)` | `NOT NULL`, `DEFAULT 'Mon-Fri'` | Working days label |
| `shift_start` | `TIME` | `NOT NULL`, `DEFAULT '09:00:00'` | Shift opening time |
| `shift_end` | `TIME` | `NOT NULL`, `DEFAULT '17:00:00'`, `CHECK (shift_end > shift_start)` | Shift closing time |
| `is_available` | `BOOLEAN` | `NOT NULL`, `DEFAULT TRUE` | Availability toggle for scheduling |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Trigger-maintained update timestamp |

---

## 5. `staff`
Non-physician hospital personnel (nurses, receptionists, pharmacists, technicians).

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `staff_id` | `SERIAL` | `PRIMARY KEY` | Surrogate staff identifier |
| `staff_code` | `VARCHAR(20)` | `NOT NULL`, `UNIQUE` | Formatted code (e.g., `STF-001`) |
| `user_id` | `INTEGER` | `UNIQUE`, `FK -> users(user_id) ON UPDATE CASCADE ON DELETE SET NULL` | Optional linked login account |
| `department_id` | `INTEGER` | `FK -> departments(department_id) ON UPDATE CASCADE ON DELETE SET NULL` | Assigned department |
| `full_name` | `VARCHAR(120)` | `NOT NULL` | Employee full name |
| `job_title` | `VARCHAR(80)` | `NOT NULL` | Operational role title |
| `employment_type` | `VARCHAR(30)` | `NOT NULL`, `DEFAULT 'Full-Time'`, `CHECK (employment_type IN ('Full-Time','Part-Time','Contract'))` | Employment classification |
| `phone` | `VARCHAR(30)` | `NOT NULL` | Contact phone |
| `email` | `VARCHAR(120)` | `NOT NULL`, `UNIQUE` | Staff email |
| `hire_date` | `DATE` | `NOT NULL`, `DEFAULT CURRENT_DATE` | Joining date |
| `salary` | `NUMERIC(12,2)` | `NOT NULL`, `DEFAULT 0.00`, `CHECK (salary >= 0)` | Monthly salary |
| `status` | `VARCHAR(20)` | `NOT NULL`, `DEFAULT 'Active'`, `CHECK (status IN ('Active','On Leave','Inactive'))` | Employment status |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Trigger-maintained update timestamp |

---

## 6. `patients`
Registered patient demographic and emergency contact records.

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `patient_id` | `SERIAL` | `PRIMARY KEY` | Surrogate patient identifier |
| `patient_code` | `VARCHAR(20)` | `NOT NULL`, `UNIQUE`, `DEFAULT ('PAT-'||YYYY||'-'||LPAD(nextval('patient_code_seq'),4,'0'))` | Sequence-generated patient code |
| `full_name` | `VARCHAR(120)` | `NOT NULL` | Patient full name |
| `date_of_birth` | `DATE` | `NOT NULL`, `CHECK (date_of_birth <= CURRENT_DATE)` | Date of birth |
| `gender` | `VARCHAR(15)` | `NOT NULL`, `CHECK (gender IN ('Male','Female','Other'))` | Gender |
| `blood_group` | `VARCHAR(5)` | `CHECK (blood_group IS NULL OR blood_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-'))` | ABO/Rh blood group |
| `phone` | `VARCHAR(30)` | `NOT NULL` | Primary phone number |
| `email` | `VARCHAR(120)` | `NULL` | Email address |
| `address` | `TEXT` | `NOT NULL` | Residential address |
| `emergency_contact_name` | `VARCHAR(120)` | `NULL` | Next-of-kin / emergency contact |
| `emergency_contact_phone` | `VARCHAR(30)` | `NULL` | Emergency contact phone |
| `allergies` | `TEXT` | `NULL` | Known medication/food allergies |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Registration timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Trigger-maintained update timestamp |

---

## 7. `appointments`
Doctor-patient scheduled visits with database-enforced conflict prevention.

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `appointment_id` | `SERIAL` | `PRIMARY KEY` | Surrogate appointment identifier |
| `appointment_code` | `VARCHAR(25)` | `NOT NULL`, `UNIQUE`, `DEFAULT ('APT-'||YYYY||'-'||LPAD(nextval('appointment_code_seq'),4,'0'))` | Sequence-generated appointment code |
| `patient_id` | `INTEGER` | `NOT NULL`, `FK -> patients(patient_id) ON UPDATE CASCADE ON DELETE RESTRICT` | Patient reference |
| `doctor_id` | `INTEGER` | `NOT NULL`, `FK -> doctors(doctor_id) ON UPDATE CASCADE ON DELETE RESTRICT` | Doctor reference |
| `booked_by_user_id` | `INTEGER` | `FK -> users(user_id) ON UPDATE CASCADE ON DELETE SET NULL` | Staff user who booked the slot |
| `appointment_date` | `DATE` | `NOT NULL` | Scheduled date |
| `appointment_time` | `TIME` | `NOT NULL` | Scheduled slot time |
| `reason` | `TEXT` | `NOT NULL` | Chief complaint / visit reason |
| `status` | `VARCHAR(20)` | `NOT NULL`, `DEFAULT 'Scheduled'`, `CHECK (status IN ('Scheduled','Confirmed','Completed','Cancelled','No-Show'))` | Lifecycle status |
| `notes` | `TEXT` | `NULL` | Reception or clinical notes |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Booking timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Trigger-maintained update timestamp |

---

## 8. `medical_records`
Clinical consultation notes, symptoms, diagnoses, and follow-up dates.

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `record_id` | `SERIAL` | `PRIMARY KEY` | Surrogate medical record ID |
| `patient_id` | `INTEGER` | `NOT NULL`, `FK -> patients(patient_id) ON UPDATE CASCADE ON DELETE RESTRICT` | Patient reference |
| `doctor_id` | `INTEGER` | `NOT NULL`, `FK -> doctors(doctor_id) ON UPDATE CASCADE ON DELETE RESTRICT` | Authoring doctor |
| `appointment_id` | `INTEGER` | `UNIQUE`, `FK -> appointments(appointment_id) ON UPDATE CASCADE ON DELETE SET NULL` | Optional 1:1 linked appointment |
| `visit_date` | `DATE` | `NOT NULL`, `DEFAULT CURRENT_DATE` | Consultation date |
| `symptoms` | `TEXT` | `NOT NULL` | Recorded symptoms |
| `diagnosis` | `VARCHAR(255)` | `NOT NULL` | Clinical diagnosis |
| `treatment_notes` | `TEXT` | `NOT NULL` | Prescribed treatment plan |
| `follow_up_date` | `DATE` | `NULL`, `CHECK (follow_up_date IS NULL OR follow_up_date >= visit_date)` | Optional follow-up visit date |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Trigger-maintained update timestamp |

---

## 9. `prescriptions`
Prescription headers issued by doctors for patients.

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `prescription_id` | `SERIAL` | `PRIMARY KEY` | Surrogate prescription ID |
| `prescription_code` | `VARCHAR(25)` | `NOT NULL`, `UNIQUE`, `DEFAULT ('RX-'||YYYY||'-'||LPAD(nextval('prescription_code_seq'),4,'0'))` | Sequence-generated code |
| `patient_id` | `INTEGER` | `NOT NULL`, `FK -> patients(patient_id) ON UPDATE CASCADE ON DELETE RESTRICT` | Patient reference |
| `doctor_id` | `INTEGER` | `NOT NULL`, `FK -> doctors(doctor_id) ON UPDATE CASCADE ON DELETE RESTRICT` | Prescribing doctor |
| `medical_record_id` | `INTEGER` | `FK -> medical_records(record_id) ON UPDATE CASCADE ON DELETE SET NULL` | Linked medical record |
| `prescribed_date` | `DATE` | `NOT NULL`, `DEFAULT CURRENT_DATE` | Date issued |
| `notes` | `TEXT` | `NULL` | General prescription instructions |
| `status` | `VARCHAR(20)` | `NOT NULL`, `DEFAULT 'Pending'`, `CHECK (status IN ('Pending','Dispensed','Cancelled'))` | Dispensing status |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Trigger-maintained update timestamp |

---

## 10. `medicines`
Pharmacy catalog and trigger-maintained stock balances.

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `medicine_id` | `SERIAL` | `PRIMARY KEY` | Surrogate medicine ID |
| `medicine_code` | `VARCHAR(25)` | `NOT NULL`, `UNIQUE`, `DEFAULT ('MED-'||LPAD(nextval('medicine_code_seq'),4,'0'))` | Sequence-generated code |
| `medicine_name` | `VARCHAR(120)` | `NOT NULL`, `UNIQUE` | Generic/brand name and strength |
| `category` | `VARCHAR(60)` | `NOT NULL` | Therapeutic category |
| `manufacturer` | `VARCHAR(100)` | `NOT NULL` | Pharmaceutical manufacturer |
| `unit` | `VARCHAR(30)` | `NOT NULL`, `DEFAULT 'Tablet'` | Dispensing unit |
| `unit_price` | `NUMERIC(10,2)` | `NOT NULL`, `CHECK (unit_price >= 0)` | Unit selling price |
| `stock_quantity` | `INTEGER` | `NOT NULL`, `DEFAULT 0`, `CHECK (stock_quantity >= 0)` | Current stock (maintained by trigger) |
| `reorder_level` | `INTEGER` | `NOT NULL`, `DEFAULT 20`, `CHECK (reorder_level >= 0)` | Low-stock alert threshold |
| `expiry_date` | `DATE` | `NOT NULL` | Batch expiration date |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Trigger-maintained update timestamp |

---

## 11. `prescription_items`
Atomic medicine lines belonging to a prescription (1NF/2NF compliance).

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `prescription_item_id` | `SERIAL` | `PRIMARY KEY` | Surrogate item ID |
| `prescription_id` | `INTEGER` | `NOT NULL`, `FK -> prescriptions(prescription_id) ON UPDATE CASCADE ON DELETE CASCADE` | Parent prescription |
| `medicine_id` | `INTEGER` | `NOT NULL`, `FK -> medicines(medicine_id) ON UPDATE CASCADE ON DELETE RESTRICT` | Prescribed medicine |
| `dosage` | `VARCHAR(60)` | `NOT NULL` | Dose amount (e.g., `500mg`) |
| `frequency` | `VARCHAR(60)` | `NOT NULL` | Administration schedule |
| `duration_days` | `INTEGER` | `NOT NULL`, `CHECK (duration_days > 0)` | Treatment duration in days |
| `quantity` | `INTEGER` | `NOT NULL`, `DEFAULT 1`, `CHECK (quantity > 0)` | Total units to dispense |
| `instructions` | `TEXT` | `NULL` | Specific patient instructions |
| *Table Constraint* | — | `UNIQUE (prescription_id, medicine_id)` | Prevents duplicate medicine lines in same RX |

---

## 12. `inventory_transactions`
Immutable ledger of every pharmacy stock movement.

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `transaction_id` | `SERIAL` | `PRIMARY KEY` | Surrogate ledger ID |
| `medicine_id` | `INTEGER` | `NOT NULL`, `FK -> medicines(medicine_id) ON UPDATE CASCADE ON DELETE RESTRICT` | Affected medicine |
| `performed_by_user_id` | `INTEGER` | `FK -> users(user_id) ON UPDATE CASCADE ON DELETE SET NULL` | User performing movement |
| `prescription_id` | `INTEGER` | `FK -> prescriptions(prescription_id) ON UPDATE CASCADE ON DELETE SET NULL` | Linked prescription if dispensed |
| `transaction_type` | `VARCHAR(20)` | `NOT NULL`, `CHECK (transaction_type IN ('RESTOCK','DISPENSE','ADJUSTMENT','EXPIRED'))` | Movement category |
| `quantity_change` | `INTEGER` | `NOT NULL`, `CHECK (quantity_change <> 0)` + directional `CHECK` | Positive/negative stock delta |
| `reference_note` | `TEXT` | `NOT NULL` | Audit explanation or batch reference |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Transaction timestamp |

---

## 13. `bills`
Patient invoice headers with trigger-maintained totals and payment status.

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `bill_id` | `SERIAL` | `PRIMARY KEY` | Surrogate bill ID |
| `invoice_number` | `VARCHAR(30)` | `NOT NULL`, `UNIQUE`, `DEFAULT ('INV-'||YYYY||'-'||LPAD(nextval('invoice_number_seq'),4,'0'))` | Sequence-generated invoice reference |
| `patient_id` | `INTEGER` | `NOT NULL`, `FK -> patients(patient_id) ON UPDATE CASCADE ON DELETE RESTRICT` | Billed patient |
| `appointment_id` | `INTEGER` | `FK -> appointments(appointment_id) ON UPDATE CASCADE ON DELETE SET NULL` | Optional linked appointment |
| `generated_by_user_id` | `INTEGER` | `FK -> users(user_id) ON UPDATE CASCADE ON DELETE SET NULL` | Billing staff user |
| `bill_date` | `DATE` | `NOT NULL`, `DEFAULT CURRENT_DATE` | Invoice issue date |
| `due_date` | `DATE` | `NOT NULL`, `DEFAULT (CURRENT_DATE + 14)`, `CHECK (due_date >= bill_date)` | Payment due date |
| `total_amount` | `NUMERIC(12,2)` | `NOT NULL`, `DEFAULT 0.00`, `CHECK (total_amount >= 0)` | Trigger-synced sum of `bill_items` |
| `paid_amount` | `NUMERIC(12,2)` | `NOT NULL`, `DEFAULT 0.00`, `CHECK (paid_amount >= 0 AND paid_amount <= total_amount)` | Trigger-synced sum of `payments` |
| `status` | `VARCHAR(20)` | `NOT NULL`, `DEFAULT 'Unpaid'`, `CHECK (status IN ('Unpaid','Partial','Paid','Cancelled'))` | Settlement state |
| `notes` | `TEXT` | `NULL` | Invoice remarks |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Trigger-maintained update timestamp |

---

## 14. `bill_items`
Itemized charges on patient invoices.

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `bill_item_id` | `SERIAL` | `PRIMARY KEY` | Surrogate line-item ID |
| `bill_id` | `INTEGER` | `NOT NULL`, `FK -> bills(bill_id) ON UPDATE CASCADE ON DELETE CASCADE` | Parent invoice |
| `item_type` | `VARCHAR(30)` | `NOT NULL`, `CHECK (item_type IN ('Consultation','Medicine','Lab','Procedure','Room','Other'))` | Charge category |
| `description` | `VARCHAR(200)` | `NOT NULL` | Line item description |
| `quantity` | `INTEGER` | `NOT NULL`, `DEFAULT 1`, `CHECK (quantity > 0)` | Billed units |
| `unit_price` | `NUMERIC(10,2)` | `NOT NULL`, `CHECK (unit_price >= 0)` | Price per unit |
| `line_total` | `NUMERIC(12,2)` | `GENERATED ALWAYS AS (quantity * unit_price) STORED` | Computed stored column |

---

## 15. `payments`
Recorded patient payment receipts linked to bills.

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `payment_id` | `SERIAL` | `PRIMARY KEY` | Surrogate payment ID |
| `payment_reference` | `VARCHAR(40)` | `NOT NULL`, `UNIQUE`, `DEFAULT ('PAY-'||YYYY||'-'||LPAD(nextval('payment_ref_seq'),5,'0'))` | Sequence-generated receipt reference |
| `bill_id` | `INTEGER` | `NOT NULL`, `FK -> bills(bill_id) ON UPDATE CASCADE ON DELETE RESTRICT` | Target invoice |
| `received_by_user_id` | `INTEGER` | `FK -> users(user_id) ON UPDATE CASCADE ON DELETE SET NULL` | Cashier/staff user |
| `amount` | `NUMERIC(12,2)` | `NOT NULL`, `CHECK (amount > 0)` | Payment amount received |
| `payment_method` | `VARCHAR(30)` | `NOT NULL`, `CHECK (payment_method IN ('Cash','Card','Bank Transfer','Insurance'))` | Payment channel |
| `payment_date` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Receipt timestamp |
| `notes` | `TEXT` | `NULL` | Transaction remarks |

---

## 16. `audit_logs`
System-wide traceability log capturing authentication events and database trigger mutations.

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `audit_id` | `BIGSERIAL` | `PRIMARY KEY` | Surrogate 64-bit log ID |
| `user_id` | `INTEGER` | `FK -> users(user_id) ON UPDATE CASCADE ON DELETE SET NULL` | Acting application user |
| `username` | `VARCHAR(50)` | `NULL` | Snapshot of username |
| `action` | `VARCHAR(50)` | `NOT NULL` | `LOGIN`, `LOGOUT`, `INSERT`, `UPDATE`, `DELETE`, etc. |
| `table_name` | `VARCHAR(60)` | `NOT NULL` | Target table name |
| `record_id` | `VARCHAR(60)` | `NULL` | Primary key of affected row |
| `old_values` | `JSONB` | `NULL` | Pre-mutation row snapshot |
| `new_values` | `JSONB` | `NULL` | Post-mutation row snapshot |
| `details` | `TEXT` | `NULL` | Human-readable summary |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Event timestamp |

---

## 17. `user_sessions`
PostgreSQL-backed session storage managed by `connect-pg-simple`.

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `sid` | `VARCHAR` | `PRIMARY KEY` | Express session identifier |
| `sess` | `JSON` | `NOT NULL` | Serialized session payload (`user`, `cookie`) |
| `expire` | `TIMESTAMP(6)` | `NOT NULL` | Session expiration timestamp (indexed) |
