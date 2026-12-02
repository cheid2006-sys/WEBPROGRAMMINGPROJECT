// public/js/register.js - Uses API 1 (POST /api/auth/register)

const FIELDS = [
  'first_name', 'last_name', 'email', 'password', 'date_of_birth', 'gender', 'phone',
  'blood_type', 'address', 'emergency_contact_name', 'emergency_contact_phone',
  'emergency_contact_relationship',
];

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('registerForm');
  const message = document.getElementById('message');
  const submitBtn = document.getElementById('submitBtn');

  // A birth date cannot be in the future.
  document.getElementById('date_of_birth').max = toYmd(new Date());

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    // Collect every field into one object, e.g. { first_name: 'Sara', ... }
    const body = {};
    FIELDS.forEach((id) => {
      const value = document.getElementById(id).value.trim();
      if (value) body[id] = value;
    });
    body.password = document.getElementById('password').value; // don't trim passwords

    // Quick checks in the browser (the server checks again).
    if (!body.first_name || !body.last_name || !body.email || !body.password) {
      showAlert(message, 'Please fill in all required fields.');
      return;
    }
    if (body.password.length < 8) {
      showAlert(message, 'Password must be at least 8 characters long.');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Creating account...';
    try {
      const data = await api('POST', '/auth/register', body);
      saveSession(data.token, data.user);
      window.location.href = 'index.html#doctors';
    } catch (err) {
      showAlert(message, err.message);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      submitBtn.disabled = false;
      submitBtn.textContent = 'Create account';
    }
  });
});
