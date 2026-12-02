// routes/specialties.js
// API 3: GET /api/specialties - List specialties (public)
const express = require('express');
const pool = require('../config/db');

const router = express.Router();

router.get('/', async (req, res) => {
  // LEFT JOIN so specialties with no doctors yet still appear (with 0).
  const [rows] = await pool.query(
    `SELECT s.specialty_id, s.specialty_name, s.description,
            COUNT(u.user_id) AS doctor_count
     FROM Specialties s
     LEFT JOIN Doctors d ON d.specialty_id = s.specialty_id
     LEFT JOIN Users u   ON u.user_id = d.user_id AND u.is_active = TRUE
     GROUP BY s.specialty_id, s.specialty_name, s.description
     ORDER BY s.specialty_name`
  );
  res.json(rows);
});

module.exports = router;
