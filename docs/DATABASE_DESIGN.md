# Database Design & Normalization — CityCare Hospital Management System

## 1. Normalization to Third Normal Form (3NF)

Every relation in the CityCare HMS PostgreSQL schema satisfies **1NF**, **2NF**, and **3NF** (defined in [Database.sql](file:///d:/Hospital-Management-System/Database.sql)):

### First Normal Form (1NF)
- Every table has an atomic primary key (`role_id`, `user_id`, `patient_id`, `doctor_id`, `appointment_id`, `bill_id`, etc.) and no repeating groups or multi-valued columns.
- **Example**: Instead of storing a comma-separated list of medicines inside `prescriptions`, each medicine line item is stored as an atomic row in `prescription_items (prescription_item_id, prescription_id, medicine_id, dosage, frequency, duration_days, quantity)`.
- **Example**: Instead of storing multiple charges in `bills`, each charge is stored atomically in `bill_items (bill_item_id, bill_id, item_type, description, quantity, unit_price, line_total)`.

### Second Normal Form (2NF)
- Every non-key attribute is **fully functionally dependent** on the entire primary key (no partial dependencies on composite keys).
- All tables use single-column surrogate primary keys (`SERIAL` / `BIGSERIAL`), and composite uniqueness constraints (`UNIQUE(prescription_id, medicine_id)` in `prescription_items`, `uq_doctor_active_slot` in `appointments`) have all row attributes dependent on the full key.
- **Example**: In `prescription_items`, `dosage`, `frequency`, and `duration_days` depend on the specific `(prescription_id, medicine_id)` item, whereas static medicine properties (`medicine_name`, `category`, `manufacturer`, `unit_price`) remain in `medicines`.

### Third Normal Form (3NF)
- There are **no transitive dependencies** between non-key attributes (every non-key column depends solely on the primary key).
- **Example 1 (`users` & `roles`)**: Role descriptions live in `roles`, referenced via `users.role_id` rather than duplicating `role_description` in every `users` row.
- **Example 2 (`doctors` & `departments`)**: Department details (`department_name`, `floor_location`, `contact_extension`) live in `departments`, referenced by `doctors.department_id` and `staff.department_id`.
- **Example 3 (`appointments`, `patients`, `doctors`)**: `appointments` stores `patient_id` and `doctor_id` foreign keys rather than copying patient phone numbers or doctor specializations into `appointments`.
- **Example 4 (`inventory_transactions` & `medicines`)**: Transaction history rows store `medicine_id` and `quantity_change`, while catalog pricing and reorder levels remain in `medicines`.

> **Controlled Derived Columns for Operational Performance**: `bills.total_amount`, `bills.paid_amount`, `bills.status`, and `medicines.stock_quantity` are maintained automatically and atomically by PostgreSQL triggers (`trg_bill_items_sync`, `trg_payments_sync`, `trg_inventory_apply_stock`) rather than manual application updates, preventing update anomalies while keeping dashboard and invoice queries fast.

---

## 2. Core Tables & Constraints

| Table | Primary Key | Foreign Keys | Key Constraints |
|---|---|---|---|
| `roles` | `role_id` | — | `UNIQUE(role_name)`, `CHECK(role_name IN (...))` |
| `users` | `user_id` | `role_id → roles` | `UNIQUE(username, email)`, `NOT NULL` |
| `departments` | `department_id` | — | `UNIQUE(department_code, department_name)` |
| `doctors` | `doctor_id` | `user_id → users`, `department_id → departments` | `UNIQUE(doctor_code, license_number, email)`, `CHECK(consultation_fee >= 0)`, `CHECK(shift_end > shift_start)` |
| `staff` | `staff_id` | `user_id → users`, `department_id → departments` | `UNIQUE(staff_code, email)`, `CHECK(salary >= 0)`, `CHECK(status IN (...))` |
| `patients` | `patient_id` | — | `UNIQUE(patient_code)`, `CHECK(date_of_birth <= CURRENT_DATE)`, `CHECK(gender IN (...))` |
| `appointments` | `appointment_id` | `patient_id → patients`, `doctor_id → doctors`, `booked_by_user_id → users` | `UNIQUE(appointment_code)`, partial unique index `uq_doctor_active_slot`, `CHECK(status IN (...))` |
| `medical_records` | `record_id` | `patient_id → patients`, `doctor_id → doctors`, `appointment_id → appointments` | `UNIQUE(appointment_id)`, `CHECK(follow_up_date >= visit_date)` |
| `prescriptions` | `prescription_id` | `patient_id → patients`, `doctor_id → doctors`, `medical_record_id → medical_records` | `UNIQUE(prescription_code)`, `CHECK(status IN ('Pending','Dispensed','Cancelled'))` |
| `prescription_items` | `prescription_item_id` | `prescription_id → prescriptions`, `medicine_id → medicines` | `UNIQUE(prescription_id, medicine_id)`, `CHECK(duration_days > 0)`, `CHECK(quantity > 0)` |
| `medicines` | `medicine_id` | — | `UNIQUE(medicine_code, medicine_name)`, `CHECK(unit_price >= 0)`, `CHECK(stock_quantity >= 0)` |
| `inventory_transactions` | `transaction_id` | `medicine_id → medicines`, `performed_by_user_id → users`, `prescription_id → prescriptions` | `CHECK(quantity_change <> 0)`, directional `CHECK` per `transaction_type` |
| `bills` | `bill_id` | `patient_id → patients`, `appointment_id → appointments`, `generated_by_user_id → users` | `UNIQUE(invoice_number)`, `CHECK(paid_amount <= total_amount)`, `CHECK(due_date >= bill_date)` |
| `bill_items` | `bill_item_id` | `bill_id → bills` | `CHECK(quantity > 0)`, `CHECK(unit_price >= 0)`, `GENERATED ALWAYS AS (quantity * unit_price) STORED` |
| `payments` | `payment_id` | `bill_id → bills`, `received_by_user_id → users` | `UNIQUE(payment_reference)`, `CHECK(amount > 0)`, `CHECK(payment_method IN (...))` |
| `audit_logs` | `audit_id` | `user_id → users` | `JSONB` snapshots (`old_values`, `new_values`) |
| `user_sessions` | `sid` | — | Stores `express-session` data via `connect-pg-simple` |
