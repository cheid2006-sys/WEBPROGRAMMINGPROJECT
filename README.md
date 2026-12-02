# CareClinic: Clinic Appointment Management System

Web Programming 1 project. Patients find a doctor, see the doctor's weekly hours, and book a free 30-minute slot. Doctors confirm or reject requests, complete visits and write medical records. Patients can read their own medical history, and the admin sees every appointment in the clinic.

## Tech stack and the three tiers

| Tier | Technology | Folder |
|---|---|---|
| 1. User interface | Plain HTML, CSS and JavaScript (`fetch`) | `public/` |
| 2. Application logic | Node.js + Express (10 REST APIs, JWT login, bcrypt) | `server.js`, `routes/`, `middleware/` |
| 3. Database | MySQL 8 (7 tables) | `database/`, connection in `config/db.js` |

```
clinic-app/
├── server.js               starts Express, serves public/ and the APIs
├── config/db.js            MySQL connection pool (mysql2)
├── middleware/
│   ├── auth.js             JWT login check + role check
│   └── validate.js         small validation helpers
├── routes/
│   ├── auth.js             API 1-2
│   ├── specialties.js      API 3
│   ├── doctors.js          API 4-5
│   ├── appointments.js     API 6-9
│   └── patients.js         API 10
├── public/                 the website (HTML/CSS/JS)
│   ├── index.html          home: specialties + doctor list
│   ├── login.html, register.html
│   ├── book.html           pick a day and a time slot
│   ├── dashboard.html      changes with the role (patient / doctor / admin)
│   ├── css/style.css
│   └── js/                 one script per page + api.js (shared helpers)
├── database/
│   ├── 01_clinic_setup.sql creates the database and 7 tables
│   ├── 02_demo_data.sql    demo users, doctors, hours, appointments, records
│   └── 03_test_queries.sql 10 example queries to check the data
├── tests/api-test.js       automatic test of all 10 APIs (npm test)
├── .env.example            settings template
└── package.json
```

## 1. What you need

* **Node.js 18 or newer**: https://nodejs.org (check with `node -v`)
* **MySQL 8** (MySQL Installer + MySQL Workbench on Windows), or MariaDB from XAMPP

## 2. Set up the database

The `.sql` files are plain text. If double-clicking does nothing, open them in VS Code, Notepad or MySQL Workbench.

**Option A: MySQL Workbench**

1. Connect to your local server.
2. *File → Open SQL Script…* → `database/01_clinic_setup.sql` → click the lightning icon to run it.
3. Do the same for `database/02_demo_data.sql`.
4. (Optional) Run `database/03_test_queries.sql` to see the data.

**Option B: command line** (run it from the `clinic-app` folder; works in CMD, PowerShell and Terminal)

```bash
mysql -u root -p -e "source database/01_clinic_setup.sql"
mysql -u root -p -e "source database/02_demo_data.sql"
```

**Start again from scratch:** run `DROP DATABASE IF EXISTS clinic_management;`, then repeat the steps above. `01_clinic_setup.sql` only works on an empty database.

> The demo appointments are dated relative to the day you load the file: last week's visits are completed, and next week's are pending or confirmed. Reload the demo data before a presentation so the dates stay fresh.

## 3. Configure and run the app

```bash
cd clinic-app
npm install
```

Copy `.env.example` to a new file named `.env` (Windows: `copy .env.example .env`, Mac/Linux: `cp .env.example .env`), then put your MySQL password in it:

```
DB_USER=root
DB_PASSWORD=your_mysql_password
JWT_SECRET=any_long_random_text
```

Start the server:

```bash
npm start          # or: npm run dev  (restarts automatically when you edit code)
```

Open **http://localhost:3000** in your browser.

## 4. Demo accounts

Every demo account uses the password **`Password123`**. The login page has buttons that fill these in for you.

| Role | Email |
|---|---|
| Patient | `sara@example.com` (also omar@, lina@, karim@, maya@example.com) |
| Doctor | `layla.mrad@clinic.com` (General Medicine, works Mon-Sat) |
| Doctor | `rami.aoun@clinic.com`, `hadi.sleiman@clinic.com`, … (one per specialty) |
| Admin | `admin@clinic.com` |

**Suggested demo flow:** log in as Sara and book Dr. Layla Mrad. Log out, log in as Layla, then confirm the booking, complete it and write the medical record. Log back in as Sara and open *Medical history*.

## 5. Test the APIs

With the server running, open a second terminal and run:

```bash
npm test
```

It calls all 10 APIs (45 checks, including error cases such as double booking, wrong role and wrong password) and prints PASS/FAIL. You can run it as often as you like, because it registers a new test patient each time.

## 6. The 10 APIs

Base URL: `http://localhost:3000/api`. Routes marked 🔒 need the header `Authorization: Bearer <token>`; you get the token from register or login.

| # | Method | Route | Who | Purpose |
|---|---|---|---|---|
| 1 | POST | `/api/auth/register` | anyone | Register a patient (creates a Users row and a Patients row in one transaction) |
| 2 | POST | `/api/auth/login` | anyone | Log in and receive a token |
| 3 | GET | `/api/specialties` | anyone | List specialties with their number of doctors |
| 4 | GET | `/api/doctors` | anyone | List doctors. Filters: `?specialty_id=3`, `?search=rami` |
| 5 | GET | `/api/doctors/:id/availability` | anyone | Weekly working hours. With `?date=2026-12-07` it also returns that day's booked times |
| 6 | GET | `/api/appointments` 🔒 | all roles | Patient: own appointments. Doctor: own. Admin: all. Filter: `?status=pending` |
| 7 | POST | `/api/appointments` 🔒 | patient | Book a 30-minute appointment |
| 8 | PATCH | `/api/appointments/:id/status` 🔒 | all roles | Confirm, reject, cancel or complete |
| 9 | POST | `/api/appointments/:id/medical-record` 🔒 | doctor | Add the medical record for a completed visit |
| 10 | GET | `/api/patients/me/medical-records` 🔒 | patient | The patient's own medical history |

These are 10 of the routes in *Clinic_Project_API_Routes.docx* (numbers 1, 2, 7, 11, 15, 22, 24, 26, 27 and 30), with the same names. Together they cover the full patient → doctor → medical record flow. Logout happens in the browser by deleting the saved token.

### Request examples

```http
POST /api/auth/register
{ "first_name": "Sara", "last_name": "Haddad", "email": "sara2@example.com",
  "password": "Password123", "date_of_birth": "1998-04-12", "phone": "+961 71 200 001" }

POST /api/auth/login
{ "email": "sara@example.com", "password": "Password123" }
→ { "token": "eyJhbGci...", "user": { "user_id": 10, "role": "patient", "patient_id": 1, ... } }

POST /api/appointments                     (🔒 patient)
{ "doctor_id": 8, "start_time": "2026-12-08 10:30", "reason": "Cough for a week" }

PATCH /api/appointments/5/status           (🔒)
{ "status": "confirmed" }

POST /api/appointments/5/medical-record    (🔒 doctor)
{ "diagnosis": "Mild bronchitis", "treatment": "Cough syrup, rest", "notes": "Return if fever" }
```

### Status codes used

`200` OK · `201` created · `400` invalid input or rule broken · `401` not logged in / bad password · `403` wrong role or not your appointment · `404` not found · `409` conflict (email taken, slot taken, record already exists) · `500` server error

## 7. Business rules (backend logic)

**Booking (API 7)**
* Only patients can book, and only for a time in the future.
* Every appointment lasts 30 minutes.
* The slot must fit inside one of the doctor's working periods for that weekday (`Doctor_Availability`).
* The doctor must not have another *pending* or *confirmed* appointment that overlaps the slot, and neither must the patient.
* The check runs inside a transaction that locks the doctor's row (`SELECT … FOR UPDATE`), so two people cannot grab the same slot at the same moment.

**Status changes (API 8)**

| Current status | Can become |
|---|---|
| pending | confirmed, rejected, cancelled |
| confirmed | completed, cancelled |
| rejected / cancelled / completed | (final, no changes) |

* Patients can only **cancel**, and only their own appointments.
* Doctors can confirm, reject, complete or cancel **their own** appointments.
* Admin can do the same for every appointment.

**Medical records (API 9)**
* Only the doctor of that appointment can add the record, and only after the visit is *completed*.
* One record per appointment (`UNIQUE` on `appointment_id`), so a second one returns `409`.

## 8. Security

* Passwords are hashed with **bcrypt**, never stored as plain text.
* Login returns a **JWT** that expires after 8 hours. Every protected route checks it, together with the user's role.
* All SQL uses **placeholders** (`?`), which prevents SQL injection.
* The frontend escapes all text before showing it (`escapeHtml`), which prevents XSS.
* Login gives the same error for an unknown email and for a wrong password.

## 9. Troubleshooting

| Problem | Fix |
|---|---|
| `Could not connect to MySQL: Access denied` | Wrong `DB_USER` / `DB_PASSWORD` in `.env` |
| `connect ECONNREFUSED 127.0.0.1:3306` | MySQL is not running. Start it (Windows: *Services → MySQL80*, or XAMPP) |
| `Unknown database 'clinic_management'` | Run `database/01_clinic_setup.sql` first |
| `Table 'Users' already exists` | The database already exists. Drop it (see step 2) or skip the setup file |
| `EADDRINUSE :3000` | Another app is using port 3000. Set `PORT=3001` in `.env` |
| Can't log in with demo accounts | Run `database/02_demo_data.sql` |
| No free slots on the booking page | That doctor's days are full or in the past. Pick another day or doctor |
