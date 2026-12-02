// routes/auth.js
// API 1: POST /api/auth/register  - Register a patient
// API 2: POST /api/auth/login     - Log in (patient, doctor or admin)
const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const { createToken } = require('../middleware/auth');
const { isEmail, isDate } = require('../middleware/validate');

const router = express.Router();

// Builds the token payload + the user object sent back to the browser.
async function buildSession(user) {
  let patientId = null;
  let doctorId = null;

  if (user.role === 'patient') {
    const [rows] = await pool.query('SELECT patient_id FROM Patients WHERE user_id = ?', [user.user_id]);
    patientId = rows.length ? rows[0].patient_id : null;
  } else if (user.role === 'doctor') {
    const [rows] = await pool.query('SELECT doctor_id FROM Doctors WHERE user_id = ?', [user.user_id]);
    doctorId = rows.length ? rows[0].doctor_id : null;
  }

  const sessionUser = {
    user_id: user.user_id,
    first_name: user.first_name,
    last_name: user.last_name,
    email: user.email,
    role: user.role,
    patient_id: patientId,
    doctor_id: doctorId,
  };

  return { token: createToken(sessionUser), user: sessionUser };
}

// ---------------------------------------------------------------------
// API 1: POST /api/auth/register
// Body: { first_name, last_name, email, password, date_of_birth?, gender?,
//         phone?, address?, blood_type?, emergency_contact_name?,
//         emergency_contact_phone?, emergency_contact_relationship? }
// ---------------------------------------------------------------------
router.post('/register', async (req, res) => {
  const b = req.body || {};
  const firstName = (b.first_name || '').trim();
  const lastName = (b.last_name || '').trim();
  const email = (b.email || '').trim().toLowerCase();
  const password = b.password || '';

  // --- validation ---
  if (!firstName || !lastName || !email || !password) {
    return res.status(400).json({ message: 'First name, last name, email and password are required.' });
  }
  if (!isEmail(email)) {
    return res.status(400).json({ message: 'Please enter a valid email address.' });
  }
  if (password.length < 8) {
    return res.status(400).json({ message: 'Password must be at least 8 characters long.' });
  }
  if (b.date_of_birth && !isDate(b.date_of_birth)) {
    return res.status(400).json({ message: 'Date of birth must look like YYYY-MM-DD.' });
  }

  const [existing] = await pool.query('SELECT user_id FROM Users WHERE email = ?', [email]);
  if (existing.length) {
    return res.status(409).json({ message: 'An account with this email already exists.' });
  }

  const passwordHash = await bcrypt.hash(password, 10);

  // A patient needs a row in Users AND a row in Patients.
  // A transaction makes sure we never end up with only one of them.
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [userResult] = await conn.query(
      `INSERT INTO Users (first_name, last_name, email, password_hash, role)
       VALUES (?, ?, ?, ?, 'patient')`,
      [firstName, lastName, email, passwordHash]
    );

    await conn.query(
      `INSERT INTO Patients (user_id, date_of_birth, gender, phone, address, blood_type,
                             emergency_contact_name, emergency_contact_phone,
                             emergency_contact_relationship)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userResult.insertId,
        b.date_of_birth || null,
        b.gender || null,
        b.phone || null,
        b.address || null,
        b.blood_type || null,
        b.emergency_contact_name || null,
        b.emergency_contact_phone || null,
        b.emergency_contact_relationship || null,
      ]
    );

    await conn.commit();

    const session = await buildSession({
      user_id: userResult.insertId,
      first_name: firstName,
      last_name: lastName,
      email,
      role: 'patient',
    });
    res.status(201).json({ message: 'Account created successfully.', ...session });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }
    throw err;
  } finally {
    conn.release();
  }
});

// ---------------------------------------------------------------------
// API 2: POST /api/auth/login
// Body: { email, password }
// ---------------------------------------------------------------------
router.post('/login', async (req, res) => {
  const email = ((req.body && req.body.email) || '').trim().toLowerCase();
  const password = (req.body && req.body.password) || '';

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  const [rows] = await pool.query('SELECT * FROM Users WHERE email = ?', [email]);
  const user = rows[0];

  // Same message for "no such email" and "wrong password" so attackers
  // cannot find out which emails are registered.
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ message: 'Invalid email or password.' });
  }
  if (!user.is_active) {
    return res.status(403).json({ message: 'This account has been deactivated. Please contact the clinic.' });
  }

  const session = await buildSession(user);
  res.json({ message: 'Logged in successfully.', ...session });
});

module.exports = router;
