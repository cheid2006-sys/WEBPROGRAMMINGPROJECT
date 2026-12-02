// routes/appointments.js
// API 6: GET   /api/appointments                    - List appointments the user can access
// API 7: POST  /api/appointments                    - Book an appointment (patient)
// API 8: PATCH /api/appointments/:id/status         - Confirm, reject, cancel or complete
// API 9: POST  /api/appointments/:id/medical-record - Add a medical record (doctor)
const express = require('express');
const pool = require('../config/db');
const { requireLogin, requireRole } = require('../middleware/auth');
const { toId, parseDateTime, toSqlDateTime, DAY_NAMES } = require('../middleware/validate');

const router = express.Router();

const SLOT_MINUTES = 30; // every appointment lasts 30 minutes
const STATUSES = ['pending', 'confirmed', 'rejected', 'cancelled', 'completed'];

// Which status can change into which (business rules).
const ALLOWED_CHANGES = {
  pending: ['confirmed', 'rejected', 'cancelled'],
  confirmed: ['completed', 'cancelled'],
  rejected: [],
  cancelled: [],
  completed: [],
};

// What each role is allowed to set.
const ROLE_CAN_SET = {
  patient: ['cancelled'],
  doctor: ['confirmed', 'rejected', 'cancelled', 'completed'],
  admin: ['confirmed', 'rejected', 'cancelled', 'completed'],
};

// Every route in this file needs a logged-in user.
router.use(requireLogin);

// Loads one appointment and checks that the logged-in user may access it.
// Returns the appointment, or sends an error response and returns null.
async function loadAppointmentFor(req, res) {
  const appointmentId = toId(req.params.id);
  if (!appointmentId) {
    res.status(400).json({ message: 'Appointment id must be a number.' });
    return null;
  }

  const [rows] = await pool.query('SELECT * FROM Appointments WHERE appointment_id = ?', [appointmentId]);
  const appt = rows[0];
  if (!appt) {
    res.status(404).json({ message: 'Appointment not found.' });
    return null;
  }

  const { role, patient_id, doctor_id } = req.user;
  const isOwner =
    role === 'admin' ||
    (role === 'patient' && appt.patient_id === patient_id) ||
    (role === 'doctor' && appt.doctor_id === doctor_id);

  if (!isOwner) {
    res.status(403).json({ message: 'This appointment does not belong to you.' });
    return null;
  }
  return appt;
}

// ---------------------------------------------------------------------
// API 6: GET /api/appointments
// Patients see their own, doctors see theirs, admins see all.
// Optional query string: ?status=pending
// ---------------------------------------------------------------------
router.get('/', async (req, res) => {
  let sql = `
    SELECT a.appointment_id, a.patient_id, a.doctor_id, a.start_time, a.end_time,
           a.status, a.reason, a.created_at,
           pu.first_name AS patient_first_name, pu.last_name AS patient_last_name,
           p.phone AS patient_phone,
           du.first_name AS doctor_first_name, du.last_name AS doctor_last_name,
           s.specialty_name, d.office_number, d.consultation_fee,
           mr.record_id, mr.diagnosis
    FROM Appointments a
    JOIN Patients p     ON p.patient_id = a.patient_id
    JOIN Users pu       ON pu.user_id = p.user_id
    JOIN Doctors d      ON d.doctor_id = a.doctor_id
    JOIN Users du       ON du.user_id = d.user_id
    JOIN Specialties s  ON s.specialty_id = d.specialty_id
    LEFT JOIN Medical_Records mr ON mr.appointment_id = a.appointment_id
    WHERE 1 = 1`;
  const params = [];

  if (req.user.role === 'patient') {
    sql += ' AND a.patient_id = ?';
    params.push(req.user.patient_id);
  } else if (req.user.role === 'doctor') {
    sql += ' AND a.doctor_id = ?';
    params.push(req.user.doctor_id);
  }

  if (req.query.status) {
    if (!STATUSES.includes(req.query.status)) {
      return res.status(400).json({ message: `status must be one of: ${STATUSES.join(', ')}.` });
    }
    sql += ' AND a.status = ?';
    params.push(req.query.status);
  }

  sql += ' ORDER BY a.start_time DESC';

  const [rows] = await pool.query(sql, params);
  res.json(rows);
});

// ---------------------------------------------------------------------
// API 7: POST /api/appointments   (patients only)
// Body: { doctor_id, start_time: "2026-12-07 09:30", reason }
// ---------------------------------------------------------------------
router.post('/', requireRole('patient'), async (req, res) => {
  const b = req.body || {};
  const doctorId = toId(b.doctor_id);
  const start = parseDateTime(b.start_time);
  const reason = (b.reason || '').trim();

  if (!doctorId || !start) {
    return res.status(400).json({ message: 'doctor_id and start_time (YYYY-MM-DD HH:MM) are required.' });
  }
  if (start <= new Date()) {
    return res.status(400).json({ message: 'Please choose a time in the future.' });
  }
  if (reason.length > 1000) {
    return res.status(400).json({ message: 'Reason is too long (1000 characters max).' });
  }

  const end = new Date(start.getTime() + SLOT_MINUTES * 60 * 1000);
  const startSql = toSqlDateTime(start);
  const endSql = toSqlDateTime(end);
  const dayName = DAY_NAMES[start.getDay()];
  const startTime = startSql.slice(11); // "09:30:00"
  const endTime = endSql.slice(11);

  if (end.getDate() !== start.getDate()) {
    return res.status(400).json({ message: 'An appointment must start and end on the same day.' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Lock the doctor's row so two patients cannot book the same slot
    // at exactly the same moment.
    const [doctors] = await conn.query(
      `SELECT d.doctor_id FROM Doctors d JOIN Users u ON u.user_id = d.user_id
       WHERE d.doctor_id = ? AND u.is_active = TRUE FOR UPDATE`,
      [doctorId]
    );
    if (!doctors.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Doctor not found.' });
    }

    // 1) The slot must fit inside the doctor's working hours for that weekday.
    const [hours] = await conn.query(
      `SELECT availability_id FROM Doctor_Availability
       WHERE doctor_id = ? AND day_of_week = ? AND start_time <= ? AND end_time >= ?`,
      [doctorId, dayName, startTime, endTime]
    );
    if (!hours.length) {
      await conn.rollback();
      return res.status(400).json({ message: `The doctor does not work at that time on ${dayName}.` });
    }

    // 2) The doctor must not already have an active appointment overlapping it.
    const [doctorClash] = await conn.query(
      `SELECT appointment_id FROM Appointments
       WHERE doctor_id = ? AND status IN ('pending', 'confirmed')
         AND start_time < ? AND end_time > ?`,
      [doctorId, endSql, startSql]
    );
    if (doctorClash.length) {
      await conn.rollback();
      return res.status(409).json({ message: 'This time slot is already booked. Please pick another one.' });
    }

    // 3) The patient must not have another appointment at the same time.
    const [patientClash] = await conn.query(
      `SELECT appointment_id FROM Appointments
       WHERE patient_id = ? AND status IN ('pending', 'confirmed')
         AND start_time < ? AND end_time > ?`,
      [req.user.patient_id, endSql, startSql]
    );
    if (patientClash.length) {
      await conn.rollback();
      return res.status(409).json({ message: 'You already have another appointment at this time.' });
    }

    const [result] = await conn.query(
      `INSERT INTO Appointments (patient_id, doctor_id, start_time, end_time, status, reason)
       VALUES (?, ?, ?, ?, 'pending', ?)`,
      [req.user.patient_id, doctorId, startSql, endSql, reason || null]
    );

    await conn.commit();

    const [rows] = await pool.query('SELECT * FROM Appointments WHERE appointment_id = ?', [result.insertId]);
    res.status(201).json({ message: 'Appointment booked. The doctor will confirm it soon.', appointment: rows[0] });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

// ---------------------------------------------------------------------
// API 8: PATCH /api/appointments/:id/status
// Body: { status: "confirmed" | "rejected" | "cancelled" | "completed" }
// ---------------------------------------------------------------------
router.patch('/:id/status', async (req, res) => {
  const newStatus = req.body && req.body.status;
  const role = req.user.role;

  if (!STATUSES.includes(newStatus)) {
    return res.status(400).json({ message: `status must be one of: ${STATUSES.join(', ')}.` });
  }
  if (!ROLE_CAN_SET[role].includes(newStatus)) {
    return res.status(403).json({ message: `A ${role} cannot mark an appointment as ${newStatus}.` });
  }

  const appt = await loadAppointmentFor(req, res);
  if (!appt) return;

  if (!ALLOWED_CHANGES[appt.status].includes(newStatus)) {
    return res.status(400).json({
      message: `A ${appt.status} appointment cannot be changed to ${newStatus}.`,
    });
  }

  await pool.query('UPDATE Appointments SET status = ? WHERE appointment_id = ?', [newStatus, appt.appointment_id]);

  const [rows] = await pool.query('SELECT * FROM Appointments WHERE appointment_id = ?', [appt.appointment_id]);
  res.json({ message: `Appointment ${newStatus}.`, appointment: rows[0] });
});

// ---------------------------------------------------------------------
// API 9: POST /api/appointments/:id/medical-record   (doctors only)
// Body: { diagnosis, treatment?, notes? }
// ---------------------------------------------------------------------
router.post('/:id/medical-record', requireRole('doctor'), async (req, res) => {
  const b = req.body || {};
  const diagnosis = (b.diagnosis || '').trim();
  const treatment = (b.treatment || '').trim();
  const notes = (b.notes || '').trim();

  if (!diagnosis) {
    return res.status(400).json({ message: 'Diagnosis is required.' });
  }

  const appt = await loadAppointmentFor(req, res);
  if (!appt) return;

  if (appt.status !== 'completed') {
    return res.status(400).json({ message: 'Mark the appointment as completed before adding a medical record.' });
  }

  try {
    const [result] = await pool.query(
      `INSERT INTO Medical_Records (appointment_id, diagnosis, treatment, notes) VALUES (?, ?, ?, ?)`,
      [appt.appointment_id, diagnosis, treatment || null, notes || null]
    );
    const [rows] = await pool.query('SELECT * FROM Medical_Records WHERE record_id = ?', [result.insertId]);
    res.status(201).json({ message: 'Medical record saved.', record: rows[0] });
  } catch (err) {
    // appointment_id is UNIQUE in Medical_Records: only one record per visit.
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'This appointment already has a medical record.' });
    }
    throw err;
  }
});

module.exports = router;
