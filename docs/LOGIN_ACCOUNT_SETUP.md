# Login Account Setup Instructions — CityCare HMS

Security Policy: No plaintext passwords or database credentials are hardcoded in source files, SQL scripts, or documentation.

---

## 1. Prerequisites
1. Ensure `.env` exists in the project root with a valid `DATABASE_URL` (Neon PostgreSQL) and `SESSION_SECRET`.
2. Ensure the database schema and seed roles/departments/doctors/staff have been initialized:
   ```powershell
   npm.cmd run db:init
   ```

---

## 2. Creating the Initial Administrator & Role Accounts

Run the interactive setup script from `D:\Hospital-Management-System`:
```powershell
npm.cmd run db:setup-users
```

You will be prompted in the terminal to enter:
1. A password (minimum 8 characters) for the initial **Administrator** account (`admin` / `admin@citycare.pk`).
2. An optional password (minimum 8 characters) to configure the three role-testing accounts (`dr.ahmed`, `reception`, `pharmacist`) linked to seeded doctor/staff profiles.

### Non-Interactive / Environment Variable Setup (Optional)
You may also pass passwords for a single terminal session without saving them to disk:
```powershell
$env:ADMIN_SETUP_PASSWORD="<your-secure-admin-password>"
$env:DEMO_ROLE_PASSWORD="<your-secure-staff-password>"
npm.cmd run db:setup-users
Remove-Item Env:ADMIN_SETUP_PASSWORD, Env:DEMO_ROLE_PASSWORD
```

---

## 3. Configured User Accounts & Role Permissions

| Username | Email | Role | Linked Record | Permitted Modules |
|---|---|---|---|---|
| `admin` | `admin@citycare.pk` | **Administrator** | — | All 13 modules (including Staff, Audit Logs, User Accounts) |
| `dr.ahmed` | `ahmed.raza@citycare.pk` | **Doctor** | `DOC-001` (Dr. Ahmed Raza) | Dashboard, Patients (view), Doctors (view), Departments (view), Appointments, Medical Records, Prescriptions, Pharmacy (view), Reports |
| `reception` | `nadia.farooq@citycare.pk` | **Receptionist** | `STF-001` (Nadia Farooq) | Dashboard, Patients (create/edit/view), Doctors (view), Departments (view), Appointments (book/reschedule/status), Billing & Payments, Reports |
| `pharmacist` | `zainab.qureshi@citycare.pk` | **Pharmacist** | `STF-002` (Zainab Qureshi) | Dashboard, Patients (view), Prescriptions (view/dispense), Pharmacy & Inventory (full), Billing (view), Reports |

---

## 4. Password Security Details
- Passwords are hashed server-side using `bcryptjs` with **12 salt rounds** before inserting/updating `users.password_hash`.
- Sessions are persisted in PostgreSQL (`user_sessions` table via `connect-pg-simple`) with `httpOnly` and `sameSite: 'lax'` cookie flags.
- Every login and logout event is recorded in `audit_logs`.
