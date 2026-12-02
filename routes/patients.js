// routes/patients.js
// API 10: GET /api/patients/me/medical-records - The patient's own medical history
const express = require('express');
const pool = require('../config/db');
const { requireLogin, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/me/medical-records', requireLogin, requireRole('patient'), async (req, res) => {
  const [rows] = await pool.query(
    `SELECT mr.record_id, mr.appointment_id, mr.diagnosis, mr.treatment, mr.notes, mr.created_at,
            a.start_time AS visit_date, a.reason,
            du.first_name AS doctor_first_name, du.last_name AS doctor_last_name,
            s.specialty_name
     FROM Medical_Records mr
     JOIN Appointments a ON a.appointment_id = mr.appointment_id
     JOIN Doctors d      ON d.doctor_id = a.doctor_id
     JOIN Users du       ON du.user_id = d.user_id
     JOIN Specialties s  ON s.specialty_id = d.specialty_id
     WHERE a.patient_id = ?
     ORDER BY a.start_time DESC`,
    [req.user.patient_id]
  );
  res.json(rows);
});

module.exports = router;
