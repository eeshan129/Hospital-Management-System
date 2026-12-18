# Viva Preparation Questions & Answers — CityCare HMS (ADBMS)

## Section A: Architecture & Technology Stack

**Q1. Why does this application run independently of XAMPP, Apache, PHP, and MySQL?**
- **Answer:** The system runs on Node.js (`v26.15.1`) using the Express.js framework on port `3000` (`server.js`). Data is persisted remotely in Neon PostgreSQL using the `pg` package over SSL, and HTML views are rendered server-side using EJS templates. XAMPP's Apache and MySQL processes are neither started nor referenced.

**Q2. How does the UI deliver interactivity without any frontend JavaScript?**
- **Answer:** Every workflow uses standard HTML5 `<form method="GET|POST">` submissions, URL query parameters for search/filtering, Bootstrap 5 CSS classes, and custom CSS3. For example, the Dashboard Monthly Appointments bar chart and Doctor Revenue bars use server-calculated percentage widths/heights (`style="height: ...%"` / `style="width: ...%"`), and mobile navigation uses native HTML `<details>/<summary>`.

**Q3. How is Role-Based Access Control (RBAC) enforced?**
- **Answer:** Authentication uses `bcryptjs` password verification and `express-session` backed by PostgreSQL (`user_sessions`). Middleware `requireAuth` and `requireRole(...roles)` in `middleware/auth.js` guard every Express route on the server. Unauthorized requests return HTTP `403 Forbidden` (rendered via `views/errors/403.ejs`), and unauthenticated requests redirect (`302`) to `/login`.

---

## Section B: Normalization & Schema Design

**Q4. How does your database achieve Third Normal Form (3NF)?**
- **Answer:**
  - **1NF:** All columns hold atomic values and repeating groups are separated (`prescription_items` from `prescriptions`; `bill_items` from `bills`).
  - **2NF:** Every non-key attribute depends on the full primary key. Composite uniqueness keys (`UNIQUE(prescription_id, medicine_id)`) only store item-specific columns (`dosage`, `frequency`, `duration_days`, `quantity`), while medicine catalog attributes stay in `medicines`.
  - **3NF:** Transitive dependencies are eliminated—`roles.description` is stored in `roles` rather than `users`; `departments.floor_location` and `contact_extension` are stored in `departments` rather than duplicated in `doctors` or `staff`; patient contact details stay in `patients` rather than `appointments` or `bills`.

**Q5. Why are `bills.total_amount`, `bills.paid_amount`, and `medicines.stock_quantity` stored if they are derived values?**
- **Answer:** They are controlled derived attributes maintained exclusively by PostgreSQL triggers (`trg_bill_items_sync`, `trg_payments_sync`, and `trg_inventory_apply_stock`) inside ACID transactions. Application code never updates `stock_quantity` or `total_amount` directly, preventing update anomalies while keeping dashboard and invoice queries fast. Additionally, `bill_items.line_total` uses PostgreSQL's `GENERATED ALWAYS AS (quantity * unit_price) STORED` column.

**Q6. Explain your foreign key `ON DELETE` strategies.**
- **Answer:**
  - `ON DELETE RESTRICT` on `patients` → `appointments`/`bills`, `doctors` → `appointments`, `medicines` → `prescription_items`, and `bills` → `payments` prevents accidental deletion of patients or medicines with historical clinical/financial records (raising SQLSTATE `23001`).
  - `ON DELETE CASCADE` on `prescriptions` → `prescription_items` and `bills` → `bill_items` removes owned child rows when a parent draft is deleted.
  - `ON DELETE SET NULL` on `users` → `audit_logs` and `departments` → `staff` preserves audit/staff history if a user or department reference is cleared.

---

## Section C: Advanced PostgreSQL Features

**Q7. How do you prevent double-booking a doctor at the same date and time?**
- **Answer:** Using two layers inside `withTransaction()`:
  1. PL/pgSQL function `fn_check_appointment_availability()` checks `doctors.is_available`, verifies the slot falls within `[shift_start, shift_end)`, and checks for existing `'Scheduled'` or `'Confirmed'` appointments.
  2. Partial unique index `uq_doctor_active_slot ON appointments (doctor_id, appointment_date, appointment_time) WHERE status IN ('Scheduled', 'Confirmed')` guarantees race-condition-safe enforcement at the storage level while allowing cancelled slots to be rebooked.

**Q8. How does atomic prescription dispensing work, and what happens if stock is insufficient?**
- **Answer:** `prescriptionModel.dispensePrescription()` opens a transaction (`BEGIN`), locks the prescription row (`FOR UPDATE`), and inserts a `'DISPENSE'` row (negative `quantity_change`) into `inventory_transactions` for each prescribed medicine. The `BEFORE INSERT` trigger `trg_inventory_apply_stock` locks the medicine row (`FOR UPDATE`) and checks `(stock_quantity + quantity_change) < 0`. If the second medicine lacks sufficient stock, the trigger raises an exception, `withTransaction()` executes `ROLLBACK`, and the first medicine's deduction and prescription status update are completely undone (**Atomicity & Consistency**).

**Q9. Explain how your PL/pgSQL cursors work and where they are used.**
- **Answer:** In `database/functions.sql`, two functions explicitly use `DECLARE ... CURSOR`, `OPEN`, `FETCH ... INTO`, `EXIT WHEN NOT FOUND`, and `CLOSE`:
  1. `fn_cursor_outstanding_bill_aging()` scans unpaid/partial bills ordered by `due_date` and classifies each row into aging buckets (`Current`, `1-15 Days Overdue`, `16-30 Days Overdue`, `30+ Days Overdue`).
  2. `fn_cursor_daily_doctor_summary(p_target_date)` uses a parameterized cursor `cur_doc_appts(c_date DATE)` to classify each doctor's daily schedule load (`Idle`, `Normal`, `Busy`, `High Load`).
  Both are executed live on the `/reports` page.

**Q10. How do database triggers know which Express user performed an insert, update, or delete?**
- **Answer:** `withTransaction()` in `config/database.js` calls PostgreSQL's `SELECT set_config('app.current_user_id', $1, true), set_config('app.current_username', $2, true)` at the start of the transaction (scoped strictly to the current transaction). The `AFTER` audit trigger `trg_fn_audit_log()` reads `current_setting('app.current_user_id', true)` and writes `user_id`, `username`, `action`, `table_name`, `record_id`, and `old_values`/`new_values` (`JSONB`) into `audit_logs`.

**Q11. Give an example of `RIGHT JOIN` and correlated subqueries in your project.**
- **Answer:**
  - `RIGHT JOIN`: The Department Performance report in `models/reportModel.js` joins `appointments` and `doctors` onto `RIGHT JOIN departments` so departments with zero appointments (such as `Central Pharmacy`) are still included with `0` visit metrics.
  - Subqueries: The Patient list uses correlated scalar subqueries for `appointment_count` and `record_count`, and the Above-Average Billed Patients report compares each patient's total billing against the nested hospital-wide average patient billing subquery.

**Q12. What did `EXPLAIN ANALYZE` prove about your indexing strategy?**
- **Answer:**
  - Filtering today's active appointments used an **Index Scan** on partial index `uq_doctor_active_slot` (`0.052 ms` execution time).
  - Case-insensitive medicine prefix search (`LOWER(medicine_name) LIKE 'amox%'`) used an **Index Scan** on expression index `idx_medicines_name_lower` (`0.676 ms` execution time).
  - Querying unpaid/partial bills ordered by `due_date` used a **Bitmap Index Scan** on composite index `idx_bills_status_due_date` (`0.054 ms` execution time).

**Q13. How do you protect against SQL Injection and credential leaks?**
- **Answer:** Every SQL query uses PostgreSQL `$1, $2, ...` parameterized placeholders via `pg`. Database credentials and `SESSION_SECRET` reside exclusively in `.env` (ignored by `.gitignore`), and `middleware/errorHandler.js` normalizes PostgreSQL errors into user-friendly messages without exposing connection strings or internal stack traces in production.
