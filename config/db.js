// config/db.js
// One shared MySQL connection pool for the whole app (database tier).
const mysql = require('mysql2/promise');

const host = process.env.DB_HOST || 'localhost';
const isLocal = ['localhost', '127.0.0.1', '::1'].includes(host);

const pool = mysql.createPool({
  host,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'clinic_management',
  waitForConnections: true,
  connectionLimit: 10,
  // Return DATE / DATETIME / TIME columns as plain strings such as
  // '2026-12-07 15:00:00' instead of JavaScript Date objects.
  // This avoids time-zone surprises in the browser.
  dateStrings: true,
  // MySQL 8 logs users in with "caching_sha2_password", which needs the
  // server's public key. Fetching it is only safe when MySQL runs on this
  // same computer, so we allow it for localhost only.
  allowPublicKeyRetrieval: isLocal,
});

module.exports = pool;
