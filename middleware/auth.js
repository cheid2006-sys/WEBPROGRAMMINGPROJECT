// middleware/auth.js
// Checks the JSON Web Token (JWT) sent by the browser and the user's role.
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'change_this_secret_in_env_file';

// Create a token after a successful login / registration.
function createToken(user) {
  return jwt.sign(user, JWT_SECRET, { expiresIn: '8h' });
}

// Route guard: the request must carry "Authorization: Bearer <token>".
function requireLogin(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: 'Please log in first.' });
  }

  try {
    req.user = jwt.verify(token, JWT_SECRET); // { user_id, role, patient_id, doctor_id, ... }
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Your session has expired. Please log in again.' });
  }
}

// Route guard: only the listed roles may continue. Use AFTER requireLogin.
function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'You are not allowed to do this.' });
    }
    next();
  };
}

module.exports = { createToken, requireLogin, requireRole };
