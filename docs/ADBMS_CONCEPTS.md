# Advanced DBMS Concepts Implemented — CityCare HMS

This document maps every Advanced Database Management Systems (ADBMS) requirement to its actual implementation in PostgreSQL and Node.js/Express.

---

## 1. Normalization & Referential Integrity
- **Schema**: [Database.sql](file:///d:/Hospital-Management-System/Database.sql) (Part 1A — 17 relational tables normalized to 3NF).
- **Referential Actions**:
  - `ON DELETE RESTRICT` protects clinical and financial history (`patients` → `appointments`, `patients` → `bills`, `bills` → `payments`, `medicines` → `prescription_items`).
  - `ON DELETE CASCADE` cleans up owned child line items (`prescriptions` → `prescription_items`, `bills` → `bill_items`).
  - `ON DELETE SET NULL` preserves historical audit/staff logs if a user account is unlinked (`users` → `audit_logs`, `departments` → `staff`).

---

## 2. Constraints
- `PRIMARY KEY` & `FOREIGN KEY` across all entity relationships.
- `UNIQUE`: `roles.role_name`, `users.username`, `users.email`, `patients.patient_code`, `doctors.license_number`, `medicines.medicine_name`, `bills.invoice_number`, `payments.payment_reference`, plus composite `UNIQUE(prescription_id, medicine_id)`.
- `CHECK`:
  - `doctors`: `consultation_fee >= 0`, `shift_end > shift_start`
  - `patients`: `date_of_birth <= CURRENT_DATE`, `gender IN ('Male', 'Female', 'Other')`, valid `blood_group`
  - `appointments`: `status IN ('Scheduled', 'Confirmed', 'Completed', 'Cancelled', 'No-Show')`
  - `inventory_transactions`: directional quantity check (`RESTOCK > 0`, `DISPENSE/EXPIRED < 0`, `ADJUSTMENT <> 0`)
  - `bills`: `total_amount >= 0`, `paid_amount >= 0`, `paid_amount <= total_amount`, `due_date >= bill_date`
  - `bill_items`: `quantity > 0`, `unit_price >= 0`, and `GENERATED ALWAYS AS (quantity * unit_price) STORED` for `line_total`
  - `payments`: `amount > 0`, valid `payment_method`
- `DEFAULT`: PostgreSQL `SEQUENCE`-backed code generators (`PAT-YYYY-XXXX`, `APT-YYYY-XXXX`, `RX-YYYY-XXXX`, `MED-XXXX`, `INV-YYYY-XXXX`, `PAY-YYYY-XXXXX`) and `TIMESTAMPTZ` defaults.

---

## 3. Joins (INNER, LEFT, RIGHT, Multi-Table)
- **Multi-table `INNER JOIN` + `LEFT JOIN`**: Implemented in `vw_patient_appointment_history` ([Database.sql](file:///d:/Hospital-Management-System/Database.sql)) joining `appointments`, `patients`, `doctors`, `departments`, and `bills`.
- **`RIGHT JOIN`**: Implemented in the Department Performance report ([reportModel.js](file:///d:/Hospital-Management-System/Backend/models/reportModel.js)) and Part 2A of [Database.sql](file:///d:/Hospital-Management-System/Database.sql) so departments with zero appointments still appear with `0` metrics.

---

## 4. Subqueries
- **Correlated & Scalar Subqueries**:
  - Patient directory ([patientModel.js](file:///d:/Hospital-Management-System/Backend/models/patientModel.js)) computes `appointment_count` and `record_count` per patient.
  - Above-Average Billed Patients report ([reportModel.js](file:///d:/Hospital-Management-System/Backend/models/reportModel.js)) compares each patient's total billed amount against the hospital-wide average patient billing computed by a nested subquery.

---

## 5. PostgreSQL Views
Defined in Part 1C of [Database.sql](file:///d:/Hospital-Management-System/Database.sql) and consumed directly by the Express models:
1. `vw_patient_appointment_history` — used in Dashboard, Patients detail, Appointments, and Reports.
2. `vw_doctor_schedules` — used on the Doctor Schedule detail page.
3. `vw_outstanding_bills` — used in Dashboard Pending Dues and Outstanding Payments report.
4. `vw_pharmacy_stock_status` — used in Pharmacy catalog, Low-Stock alerts, and Stock Valuation report.
5. `vw_department_statistics` — used on the Departments overview page.

---

## 6. PL/pgSQL Functions
Defined in Part 1D of [Database.sql](file:///d:/Hospital-Management-System/Database.sql):
1. `fn_check_appointment_availability(p_doctor_id, p_date, p_time, p_exclude_id)` — verifies doctor availability, shift window, and absence of conflicting active bookings.
2. `fn_calculate_bill_total(p_bill_id)` — aggregates `bill_items.line_total`.
3. `fn_calculate_outstanding_balance(p_bill_id)` — returns remaining unpaid balance (`0` if cancelled).
4. `fn_record_bill_payment(p_bill_id, p_amount, p_method, p_user_id, p_notes)` — locks the bill row (`FOR UPDATE`), validates overpayment limits, and inserts the payment atomically.

---

## 7. Triggers
Defined in Part 1E of [Database.sql](file:///d:/Hospital-Management-System/Database.sql):
1. `trg_fn_set_updated_at()` — keeps `updated_at` current on all core tables.
2. `trg_inventory_apply_stock` (`BEFORE INSERT ON inventory_transactions`) — locks the medicine row (`FOR UPDATE`), rejects negative resulting stock with `RAISE EXCEPTION`, and updates `medicines.stock_quantity`.
3. `trg_bill_items_sync` (`AFTER INSERT OR UPDATE OR DELETE ON bill_items`) — recalculates `bills.total_amount` and updates `bills.status` (`Unpaid` / `Partial` / `Paid`).
4. `trg_payments_sync` (`AFTER INSERT OR UPDATE OR DELETE ON payments`) — recalculates `bills.paid_amount` and `bills.status`.
5. `trg_audit_*` (`AFTER INSERT OR UPDATE OR DELETE`) — records old/new `JSONB` snapshots and transaction-local user context (`app.current_user_id`, `app.current_username`) into `audit_logs`.

---

## 8. Transactions & ACID Properties
Implemented via `withTransaction()` in [Backend/config/database.js](file:///d:/Hospital-Management-System/Backend/config/database.js) using explicit `BEGIN`, `COMMIT`, and `ROLLBACK`:
- **Atomicity**: Multi-step operations (booking appointments, creating bills with items, dispensing multi-item prescriptions, recording payments) either commit completely or roll back completely. For example, if the 2nd medicine in a prescription lacks stock, `trg_inventory_apply_stock` fails and the 1st medicine's stock deduction is rolled back.
- **Consistency**: Every transaction transitions the database from one valid constraint-satisfying state to another (`paid_amount <= total_amount`, `stock_quantity >= 0`, no double-booked slots).
- **Isolation**: `SELECT ... FOR UPDATE` row-level locks in `fn_record_bill_payment()` and `trg_inventory_apply_stock()` prevent concurrent lost updates or double-spending/overselling.
- **Durability**: Committed transactions are persisted to Neon PostgreSQL WAL storage before HTTP redirects return success to the user.

---

## 9. PL/pgSQL Cursors (`DECLARE` / `OPEN` / `FETCH` / `CLOSE`)
Implemented in Part 1D of [Database.sql](file:///d:/Hospital-Management-System/Database.sql) and displayed live in `/reports`:
1. `fn_cursor_outstanding_bill_aging()` — declares `cur_bills CURSOR`, opens it, fetches unpaid/partial bills row by row, classifies each into aging buckets (`Current`, `1-15 Days Overdue`, `16-30 Days Overdue`, `30+ Days Overdue`), and closes the cursor.
2. `fn_cursor_daily_doctor_summary(p_target_date)` — parameterized cursor `cur_doc_appts(c_date DATE)` that opens, fetches per-doctor counts, assigns workload labels (`Idle`, `Normal`, `Busy`, `High Load`), and closes cleanly.

---

## 10. Indexing & Query Optimization (`EXPLAIN ANALYZE`)
Defined in Part 1B of [Database.sql](file:///d:/Hospital-Management-System/Database.sql), including expression indexes (`LOWER(full_name)`, `LOWER(medicine_name)`), composite indexes (`(appointment_date, status)`, `(patient_id, status)`), and partial unique index `uq_doctor_active_slot`.

### Observed Execution Plans on Neon PostgreSQL 18.7

#### Query A — Today's Active Appointments
```sql
EXPLAIN ANALYZE
SELECT a.appointment_code, a.appointment_date, a.appointment_time, p.full_name
FROM appointments a
INNER JOIN patients p ON a.patient_id = p.patient_id
WHERE a.appointment_date = CURRENT_DATE
  AND a.status IN ('Scheduled', 'Confirmed')
ORDER BY a.appointment_time;
```
**Observed Plan:**
```text
Sort  (cost=16.61..16.62 rows=1 width=338) (actual time=0.029..0.030 rows=2.00 loops=1)
  Sort Key: a.appointment_time
  Sort Method: quicksort  Memory: 25kB
  Buffers: shared hit=9
  ->  Nested Loop  (cost=0.29..16.60 rows=1 width=338) (actual time=0.021..0.024 rows=2.00 loops=1)
        Buffers: shared hit=9
        ->  Index Scan using uq_doctor_active_slot on appointments a  (cost=0.15..8.18 rows=1 width=84) (actual time=0.016..0.017 rows=2.00 loops=1)
              Index Cond: (appointment_date = CURRENT_DATE)
              Buffers: shared hit=5
        ->  Index Scan using patients_pkey on patients p  (cost=0.14..8.16 rows=1 width=262) (actual time=0.002..0.002 rows=1.00 loops=2)
              Index Cond: (patient_id = a.patient_id)
              Buffers: shared hit=4
Planning Time: 0.181 ms
Execution Time: 0.052 ms
```
**Why it helps**: Because `uq_doctor_active_slot` is a partial index filtered on `status IN ('Scheduled', 'Confirmed')`, PostgreSQL scans only active appointment slots matching `CURRENT_DATE` and joins `patients` via `patients_pkey`, avoiding sequential scans over historical completed/cancelled appointments.

#### Query B — Case-Insensitive Prefix Medicine Search
```sql
EXPLAIN ANALYZE
SELECT medicine_id, medicine_name, stock_quantity, reorder_level
FROM medicines
WHERE LOWER(medicine_name) LIKE 'amox%';
```
**Observed Plan:**
```text
Index Scan using idx_medicines_name_lower on medicines  (cost=0.14..8.17 rows=1 width=270) (actual time=0.014..0.015 rows=1.00 loops=1)
  Index Cond: ((lower((medicine_name)::text) >= 'amox'::text) AND (lower((medicine_name)::text) < 'amoy'::text))
  Filter: (lower((medicine_name)::text) ~~ 'amox%'::text)
  Buffers: shared hit=3
Planning Time: 1.558 ms
Execution Time: 0.676 ms
```
**Why it helps**: Standard B-tree indexes on `medicine_name` are bypassed by `LOWER(medicine_name)`. Creating the expression index `idx_medicines_name_lower ON medicines (LOWER(medicine_name))` enables PostgreSQL to convert `LIKE 'amox%'` into an index range scan (`>= 'amox'` and `< 'amoy'`).
