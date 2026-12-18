================================================================================
CITYCARE HOSPITAL MANAGEMENT SYSTEM (ADBMS PROJECT)
Step-by-Step Setup, Neon PostgreSQL Configuration, and Login Guide
================================================================================

1. TECHNOLOGY STACK
-------------------
- Frontend : HTML5, CSS3, Bootstrap 5 (CSS & Icons only — zero frontend JS)
- Backend  : Node.js + Express.js + EJS (server-side rendering)
- Database : Neon PostgreSQL (SQL + PL/pgSQL)
- Note     : Runs completely independently of XAMPP, Apache, PHP, and MySQL.

2. PROJECT FOLDER STRUCTURE
---------------------------
Hospital-Management-System/
  ├── Frontend/           HTML/EJS templates (views/) & CSS/Bootstrap (public/)
  ├── Backend/            Node.js Express server, routes, controllers, models, config
  ├── Database.sql        Complete PostgreSQL schema, indexes, views, functions,
  │                       triggers, cursors, sample data, and demo queries
  ├── docs/               ERD (PNG/PDF/HTML/MD), Data Dictionary, Normalization,
  │                       ADBMS Concepts, and Viva Q&A
  ├── .env.example        Template for environment variables
  ├── .gitignore          Excludes node_modules, .env, logs, and .zip archives
  ├── package.json        Dependencies and npm scripts
  ├── package-lock.json   Exact dependency lockfile
  ├── README.md           Markdown documentation
  └── README.txt          This quick-start guide

3. PREREQUISITES
----------------
- Node.js (v18 or newer, tested on Node.js v26.15.1) and npm installed.
- A Neon PostgreSQL database (https://neon.tech) and its connection string.

4. STEP-BY-STEP INSTALLATION
----------------------------
Step 1: Open PowerShell or Command Prompt inside the extracted project folder:
        cd Hospital-Management-System

Step 2: Install Node.js dependencies:
        npm.cmd install
        (If using Command Prompt or if PowerShell allows scripts, `npm install` works.)

Step 3: Configure Neon PostgreSQL & Session Secret:
        a) Copy `.env.example` to `.env` in the project root folder.
        b) Open `.env` and fill in:
             PORT=3000
             NODE_ENV=development
             SESSION_SECRET=<enter-any-long-random-string-here>
             DATABASE_URL=<paste-your-neon-postgresql-connection-string>

        IMPORTANT: Never commit `.env` or share your real DATABASE_URL publicly.

Step 4: Initialize the Neon PostgreSQL Database (first-time setup):
        npm.cmd run db:init

        What this does:
        - Reads Part 1 of `Database.sql` (up to END OF EXECUTABLE INITIALIZATION)
        - Creates all 17 normalized 3NF tables, constraints, indexes, 5 views,
          PL/pgSQL functions, 2 explicit cursors, triggers, and sample seed data.
        - Safe to re-run (uses IF NOT EXISTS / ON CONFLICT DO NOTHING).

Step 5: Create Login Accounts (Administrator & Role Accounts):
        npm.cmd run db:setup-users

        What this does:
        - Prompts you to choose a password (min 8 characters) for `admin`
          and optionally for the role accounts (`dr.ahmed`, `reception`, `pharmacist`).
        - Hashes passwords securely with bcrypt (12 salt rounds) into PostgreSQL.

5. HOW TO START AND STOP THE APPLICATION
----------------------------------------
- Start the server:
    npm.cmd start
  (Or directly: node Backend/server.js)

- Open in browser:
    http://localhost:3000

- Stop the server:
    Press Ctrl + C in the terminal window where Node.js is running.

6. CONFIGURED USER ROLES & PERMISSIONS
--------------------------------------
1) Administrator (`admin`):
   Full access to all 13 modules (including Staff, User Accounts, Audit Logs).
2) Doctor (`dr.ahmed`):
   Dashboard, Patients (view), Doctors/Departments (view), Appointments,
   Medical Records, Prescriptions, Pharmacy (view), Reports.
3) Receptionist (`reception`):
   Dashboard, Patients (create/edit/view), Doctors/Departments (view),
   Appointments (book/reschedule/status), Billing & Payments, Reports.
4) Pharmacist (`pharmacist`):
   Dashboard, Patients (view), Prescriptions (view/dispense),
   Pharmacy & Inventory (full + stock movements), Billing (view), Reports.

7. DOCUMENTATION FOR UNIVERSITY VIVA
------------------------------------
- ER Diagram (PNG & PDF)         : docs/diagrams/ER_Diagram.png & ER_Diagram.pdf
- Relational Schema (PNG & PDF)  : docs/diagrams/Relational_Schema.png & .pdf
- Data Dictionary (17 tables)    : docs/DATA_DICTIONARY.md
- Normalization (1NF/2NF/3NF)    : docs/DATABASE_DESIGN.md
- Advanced DBMS & EXPLAIN Plans  : docs/ADBMS_CONCEPTS.md
- Viva Questions & Answers       : docs/VIVA_QA.md
================================================================================
