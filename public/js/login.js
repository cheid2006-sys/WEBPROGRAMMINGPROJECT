// public/js/login.js - Uses API 2 (POST /api/auth/login)

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('loginForm');
  const message = document.getElementById('message');
  const submitBtn = document.getElementById('submitBtn');
  const next = new URLSearchParams(location.search).get('next');

  if (next) showAlert(message, 'Please log in to continue.', 'info');

  // Demo buttons fill in the form (handy for the project presentation).
  document.querySelectorAll('.demo-accounts button').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('email').value = btn.dataset.email;
      document.getElementById('password').value = 'Password123';
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;

    if (!email || !password) {
      showAlert(message, 'Please enter your email and password.');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Logging in...';
    try {
      const data = await api('POST', '/auth/login', { email, password });
      saveSession(data.token, data.user);
      // Only follow "next" if it is a page of this site (no "//" or ":").
      const safeNext = next && /^[\w-]+\.html(\?[\w=&%-]*)?$/.test(next) ? next : 'dashboard.html';
      window.location.href = safeNext;
    } catch (err) {
      showAlert(message, err.message);
      submitBtn.disabled = false;
      submitBtn.textContent = 'Log in';
    }
  });
});
