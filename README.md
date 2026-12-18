# CityCare HMS — Advanced DBMS Hospital Management System

A full-stack Hospital Management System built for an Advanced Database Management Systems (ADBMS) university project using **Node.js**, **Express.js**, **EJS**, **Bootstrap 5 (CSS only)**, **CSS3**, **HTML5**, and **Neon PostgreSQL**.

> **Frontend Stack Compliance**: Zero frontend JavaScript is used anywhere in this application (no `.js` scripts, no inline `<script>` tags, no Bootstrap JS bundle). All interactivity—navigation, search/filtering, form submissions, CRUD mutations, and pure-CSS dashboard charts—operates via HTML5 forms, CSS3, and server-side rendering.

---

## Technology Stack

- **Runtime**: Node.js (`v26.15.1`)
- **Backend**: Express.js (`express`, `express-session`, `connect-pg-simple`, `bcryptjs`, `dotenv`)
- **Templating**: EJS (`ejs`, server-side only)
- **Database**: Neon PostgreSQL (`pg` driver, SQL & PL/pgSQL)
- **Frontend**: HTML5, CSS3, Bootstrap 5 CSS & Bootstrap Icons CSS

---

## Project Structure

```text
Hospital-Management-System/
├── Frontend/
│   ├── public/css/              # Local Bootstrap 5 CSS, Bootstrap Icons CSS & custom style.css
│   └── views/                   # Server-rendered EJS templates across all 13 modules
├── Backend/
│   ├── config/database.js       # pg Pool, parameterized query helpers, ACID withTransaction()
│   ├── controllers/             # Server-side validation & request handlers
│   ├── middleware/              # Session auth, role authorization (RBAC), error handlers
│   ├── models/                  # Parameterized PostgreSQL queries, views, functions & transactions
│   ├── routes/                  # Express route modules with role guards
│   ├── scripts/
│   │   ├── init-db.js           # Executes Part 1 of Database.sql idempotently
│   │   └── setup-users.js       # Securely creates initial Administrator & role accounts
│   ├── utils/validators.js      # Input validators, formatters, PostgreSQL error normalization
│   ├── app.js                   # Express app & PostgreSQL session store configuration
│   └── server.js                # Application entry point
├── Database.sql                 # Unified SQL: Part 1 (Init) + Part 2 (Demo/Viva Queries)
├── docs/
│   ├── diagrams/                # ER Diagram & Relational Schema (PNG, PDF, HTML)
│   ├── DATA_DICTIONARY.md       # Complete table & column dictionary (17 tables)
│   ├── DATABASE_DESIGN.md       # 1NF/2NF/3NF normalization & constraints documentation
│   ├── ADBMS_CONCEPTS.md        # All ADBMS implementations & observed EXPLAIN ANALYZE plans
│   ├── LOGIN_ACCOUNT_SETUP.md   # Role account setup & permissions
│   └── VIVA_QA.md               # University viva preparation Q&A
├── .env.example                 # Environment template (keep real .env local & untracked)
├── .gitignore                   # Excludes node_modules, .env, logs, and .zip archives
├── package.json
├── package-lock.json
├── README.md
└── README.txt                   # Simple step-by-step group setup guide
```

---

## Setup & Installation

### 1. Prerequisites
- Node.js 18+ and npm (`npm.cmd` on Windows PowerShell if script execution policy is restricted)
- A Neon PostgreSQL database connection string

### 2. Install Dependencies
```powershell
npm.cmd install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your Neon PostgreSQL `DATABASE_URL` and a strong `SESSION_SECRET`:
```env
PORT=3000
NODE_ENV=development
SESSION_SECRET=replace-with-a-long-random-secret
DATABASE_URL=postgresql://<user>:<password>@<endpoint-host>.neon.tech/<database>?sslmode=require
```
> `.env` is excluded via `.gitignore`. Never commit or share database credentials.

### 4. Initialize the PostgreSQL Database
Run the database initialization script to create tables, indexes, views, PL/pgSQL functions/cursors, triggers, and seed data:
```powershell
npm.cmd run db:init
```

### 5. Create Initial Administrator & Role Accounts
Passwords are never hardcoded in source files. Run the interactive user setup script:
```powershell
npm.cmd run db:setup-users
```
Or supply setup passwords via temporary session environment variables:
```powershell
$env:ADMIN_SETUP_PASSWORD="<your-admin-password>"
$env:DEMO_ROLE_PASSWORD="<your-staff-password>"
npm.cmd run db:setup-users
```
This configures:
- `admin` (`Administrator`)
- `dr.ahmed` (`Doctor` — linked to `DOC-001`)
- `reception` (`Receptionist` — linked to `STF-001`)
- `pharmacist` (`Pharmacist` — linked to `STF-002`)

### 6. Start the Application
```powershell
npm.cmd start
```
Open `http://localhost:3000` in your browser.

---

## Implemented Modules & Role Permissions

| Module | Administrator | Doctor | Receptionist | Pharmacist |
|---|:---:|:---:|:---:|:---:|
| Dashboard (Live KPIs & CSS Charts) | Yes | Yes | Yes | Yes |
| Patient Management | Full CRUD | View/Search | Create/Edit/View | View/Search |
| Doctor Management | Full CRUD | View | View/Search | — |
| Department Management | Full CRUD | View | View | — |
| Appointment Management | Full CRUD | View/Status | Book/Reschedule/Status | — |
| Medical Records | Full CRUD | Full CRUD | — | — |
| Prescriptions | Full | Create/View/Cancel | — | View/Dispense |
| Pharmacy & Inventory | Full | View | — | Full + Stock Movements |
| Billing & Payments | Full | — | Create/Items/Payments | View |
| Staff Management | Full CRUD | — | — | — |
| Reports & ADBMS Analytics | Yes | Yes | Yes | Yes |
| Audit Logs & User Accounts | Yes | — | — | — |

---

## Documentation References
- ER Diagram & Cardinalities: [docs/ERD.md](docs/ERD.md)
- 3NF Normalization & Constraints: [docs/DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md)
- Advanced DBMS Implementation & `EXPLAIN ANALYZE`: [docs/ADBMS_CONCEPTS.md](docs/ADBMS_CONCEPTS.md)
