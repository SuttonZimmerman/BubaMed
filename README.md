# BubaMed

BubaMed is a database-backed patient-care web application. Patients can view
their care information and schedules, nurses can manage care records and track
their shifts, and administrators can manage schedules and account roles.

## Features

- Patient, nurse, and administrator accounts
- Recurring patient and nurse schedules
- Medication records with an amount and unit
- Checkup records for blood sugar and weight
- Staff timeclock, break tracking, and biweekly work-hour summaries
- Administrator page for changing account roles
- Responsive dashboard with patient- or staff-specific information

## Roles

| Role | Code | Main permissions |
| --- | --- | --- |
| Patient | `100` | View their own schedule, medication records, and checkups |
| Nurse | `101` | View and add events to their own schedule; record medications and checkups; use the timeclock |
| Administrator | `199` | Manage patient and nurse schedules, record care information, use the timeclock, and change account roles |

New signups receive the Patient role. Administrators can assign the Nurse or
Administrator role from **Manage people**.

## Technology

- Frontend: HTML, CSS, and browser JavaScript
- Backend: Node.js and Express
- Database: MariaDB
- Password hashing: `bcryptjs`
- Database configuration: `dotenv`

## Setup

### Prerequisites

- Node.js (20 or newer recommended)
- MariaDB Server

### 1. Create and initialize the database

Create a database, select it, then run the schema and role seed scripts from the
repository root. For example, in the MariaDB client:

```sql
CREATE DATABASE bubamed;
USE bubamed;
SOURCE sql/DatabaseCreation.sql;
SOURCE sql/DatabaseRoleEntry.sql;
```

Run the role seed once. The application uses role codes `100`, `101`, and `199`;
the seed also includes a test role.

### 2. Configure the database connection

Create `backend/.env` with the connection details for your MariaDB instance:

```dotenv
DB_HOST=localhost
DB_USER=your_database_user
DB_PASSWORD=your_database_password
DB_NAME=bubamed
```

Use the same database name you created above. Keep this file private; `.env`
files are excluded by `.gitignore`.

### 3. Install dependencies and start the server

From the repository root:

```sh
cd backend
npm install
node server.js
```

The server listens on `http://localhost:3000` by default. Open that address in a
browser to use the application.

### 4. Set up the first administrator

Create an account through the signup page. New accounts are patients. To
bootstrap the first administrator, update the role for the account you control
in the selected database:

```sql
UPDATE Persons
SET RoleCode = '199'
WHERE Email = 'admin@example.com';
```

Sign in again with that account. The administrator can then assign roles to
other people from **Manage people**.

## Application pages

- **Home** — patient schedule and care overview, or staff shift and pay-period summary
- **Schedule** — patients view their own events; nurses add events to their own schedule; administrators can select patients or nurses
- **Medications** — view medication records; nurses and administrators can add records
- **Checkup** — view checkup records; nurses and administrators can record blood sugar and weight
- **Timeclock** — staff clock in and out, start and end breaks, and review hours
- **Manage people** — administrators view accounts and change roles

## API overview

The Express server mounts these route groups:

| Route | Purpose |
| --- | --- |
| `/api/persons` | Signup, login, and person records |
| `/api/schedules` | Schedule recipients, events, and schedule creation |
| `/api/medications` | Patient medication records |
| `/api/checkups` | Patient checkup records |
| `/api/timeclock` | Staff shifts and biweekly summaries |
| `/api/breaks` | Start and end staff breaks |
| `/api/admin/people` | Administrator people listing and role updates |

## Database tables

- `Persons` and `Roles` store accounts and role definitions.
- `PatientSchedule` stores the scheduled person, time, and repeat days.
- `EventList` stores each schedule event's name and optional description.
- `PatientMedication` stores medication names, amounts, and administration times.
- `PatientTest` stores checkup measurements.
- `TimeClock` and `Break` store shifts and break intervals.

## Development notes

- The backend reads its database settings from `backend/.env`.
- `backend/package.json` does not currently define an automated test suite.
- The biweekly timeclock cycle is anchored to December 6, 2026.

## Security notice

BubaMed is a development project, not a production-ready medical records system.
Passwords are hashed, but account identity and role information are also kept in
browser storage and sent by the client to API routes. Do not use real patient
information or deploy this application publicly until server-side
authentication, authorization, and appropriate privacy protections are added.
