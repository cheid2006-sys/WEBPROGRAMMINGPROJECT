// routes/doctors.js
// API 4: GET /api/doctors                  - List doctors (public)
// API 5: GET /api/doctors/:id/availability - Get a doctor's working hours (public)
const express = require('express');
const pool = require('../config/db');
const { toId, isDate, DAY_NAMES } = require('../middleware/validate');

const router = express.Router();

// ---------------------------------------------------------------------
// API 4: GET /api/doctors
// Optional query string:  ?specialty_id=3   ?search=rami
// ---------------------------------------------------------------------
router.get('/', async (req, res) => {
  let sql = `
    SELECT d.doctor_id, u.first_name, u.last_name, d.specialty_id, s.specialty_name,
           d.phone, d.qualification, d.years_experience, d.consultation_fee,
           d.office_number, d.bio
    FROM Doctors d
    JOIN Users u       ON u.user_id = d.user_id
    JOIN Specialties s ON s.specialty_id = d.specialty_id
    WHERE u.is_active = TRUE`;
  const params = [];

  if (req.query.specialty_id) {
    const specialtyId = toId(req.query.specialty_id);
    if (!specialtyId) return res.status(400).json({ message: 'specialty_id must be a number.' });
    sql += ' AND d.specialty_id = ?';
    params.push(specialtyId);
  }

  if (req.query.search) {
    sql += ` AND CONCAT(u.first_name, ' ', u.last_name) LIKE ?`;
    params.push(`%${req.query.search.trim()}%`);
  }

  sql += ' ORDER BY s.specialty_name, u.last_name';

  const [rows] = await pool.query(sql, params);
  res.json(rows);
});

// ---------------------------------------------------------------------
// API 5: GET /api/doctors/:id/availability
// Returns the doctor's weekly working hours.
// With ?date=YYYY-MM-DD it also returns that day's hours and the times
// that are already booked, so the booking page can show free slots.
// ---------------------------------------------------------------------
router.get('/:id/availability', async (req, res) => {
  const doctorId = toId(req.params.id);
  if (!doctorId) return res.status(400).json({ message: 'Doctor id must be a number.' });

  const [doctors] = await pool.query(
    `SELECT d.doctor_id, u.first_name, u.last_name, s.specialty_name, d.consultation_fee, d.office_number
     FROM Doctors d
     JOIN Users u       ON u.user_id = d.user_id
     JOIN Specialties s ON s.specialty_id = d.specialty_id
     WHERE d.doctor_id = ? AND u.is_active = TRUE`,
    [doctorId]
  );
  if (!doctors.length) return res.status(404).json({ message: 'Doctor not found.' });

  const [weekly] = await pool.query(
    `SELECT availability_id, day_of_week,
            TIME_FORMAT(start_time, '%H:%i') AS start_time,
            TIME_FORMAT(end_time, '%H:%i')   AS end_time
     FROM Doctor_Availability
     WHERE doctor_id = ?
     ORDER BY FIELD(day_of_week, 'Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'),
              start_time`,
    [doctorId]
  );

  const result = { doctor: doctors[0], weekly };

  if (req.query.date) {
    const date = req.query.date;
    if (!isDate(date)) return res.status(400).json({ message: 'date must look like YYYY-MM-DD.' });

    const [y, m, d] = date.split('-').map(Number);
    const dayName = DAY_NAMES[new Date(y, m - 1, d).getDay()];

    // Only pending and confirmed appointments block a time slot.
    const [booked] = await pool.query(
      `SELECT DATE_FORMAT(start_time, '%H:%i') AS start_time,
              DATE_FORMAT(end_time, '%H:%i')   AS end_time
       FROM Appointments
       WHERE doctor_id = ? AND DATE(start_time) = ? AND status IN ('pending', 'confirmed')
       ORDER BY start_time`,
      [doctorId, date]
    );

    result.date = date;
    result.day_of_week = dayName;
    result.hours = weekly.filter((w) => w.day_of_week === dayName);
    result.booked = booked;
  }

  res.json(result);
});

module.exports = router;
