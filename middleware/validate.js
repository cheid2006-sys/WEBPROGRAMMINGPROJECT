// middleware/validate.js
// Small helper functions used by several routes.

// Turn "5" into 5. Returns null for anything that is not a positive whole number.
function toId(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function isEmail(value) {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

// Accepts "2026-12-07 09:30", "2026-12-07T09:30" or "2026-12-07 09:30:00".
// Returns a JavaScript Date in the server's local time, or null if invalid.
function parseDateTime(value) {
  if (typeof value !== 'string') return null;
  const m = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return null;
  const [, y, mo, d, h, mi] = m.map(Number);
  const date = new Date(y, mo - 1, d, h, mi, 0);
  // Reject impossible dates such as 2026-02-31
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  return date;
}

function isDate(value) {
  return typeof value === 'string' && parseDateTime(value + ' 00:00') !== null;
}

const pad = (n) => String(n).padStart(2, '0');

// Date -> "2026-12-07 09:30:00" (the format MySQL DATETIME uses)
function toSqlDateTime(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
         `${pad(date.getHours())}:${pad(date.getMinutes())}:00`;
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

module.exports = { toId, isEmail, parseDateTime, isDate, toSqlDateTime, DAY_NAMES };
