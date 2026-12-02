// server.js - starts the Express web server
// Tier 1 (UI):        public/      HTML, CSS and JavaScript sent to the browser
// Tier 2 (logic):     routes/ + middleware/   the 10 REST APIs
// Tier 3 (database):  MySQL, accessed through config/db.js
require('dotenv').config({ quiet: true });

const express = require('express');
const path = require('path');
const pool = require('./config/db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());                                  // read JSON request bodies
app.use(express.static(path.join(__dirname, 'public')));  // serve the frontend

// ---- The 10 APIs ----
app.use('/api/auth', require('./routes/auth'));               // 1-2
app.use('/api/specialties', require('./routes/specialties')); // 3
app.use('/api/doctors', require('./routes/doctors'));         // 4-5
app.use('/api/appointments', require('./routes/appointments')); // 6-9
app.use('/api/patients', require('./routes/patients'));       // 10

// Unknown /api/... address
app.use('/api', (req, res) => {
  res.status(404).json({ message: `No API route for ${req.method} ${req.originalUrl}` });
});

// Error handler: Express 5 sends any error thrown in an async route here.
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'The request body is not valid JSON.' });
  }
  console.error(err);
  res.status(500).json({ message: 'Something went wrong on the server.' });
});

// Check the database connection, then start listening.
pool.query('SELECT 1')
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Clinic app running at http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Could not connect to MySQL:', err.message);
    console.error('Check DB_HOST, DB_USER, DB_PASSWORD and DB_NAME in your .env file.');
    process.exit(1);
  });
