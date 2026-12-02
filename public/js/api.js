// public/js/api.js
// Shared helpers used by every page: calling the backend, login state,
// the navigation bar, and small formatting functions.

const API_BASE = '/api';

// ---------- Login state (saved in the browser's localStorage) ----------
function getToken() {
  return localStorage.getItem('token');
}

function getUser() {
  const raw = localStorage.getItem('user');
  return raw ? JSON.parse(raw) : null;
}

function saveSession(token, user) {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
}

function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.href = 'index.html';
}

// Send the user to the login page if they are not logged in
// (or don't have one of the allowed roles).
function requireAuth(roles) {
  const user = getUser();
  if (!user || !getToken()) {
    const next = encodeURIComponent(location.pathname.split('/').pop() + location.search);
    window.location.href = `login.html?next=${next}`;
    return null;
  }
  if (roles && !roles.includes(user.role)) {
    window.location.href = 'dashboard.html';
    return null;
  }
  return user;
}

// ---------- Calling the backend ----------
// Example: const doctors = await api('GET', '/doctors');
async function api(method, path, body) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(API_BASE + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  let data = null;
  try { data = await res.json(); } catch (e) { /* empty response */ }

  // Token expired or invalid: clear it and ask the user to log in again.
  if (res.status === 401 && token) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }

  if (!res.ok) {
    const error = new Error((data && data.message) || `Request failed (${res.status})`);
    error.status = res.status;
    throw error;
  }
  return data;
}

// ---------- Navigation bar ----------
function renderNavbar() {
  const nav = document.getElementById('navbar');
  if (!nav) return;
  const user = getUser();

  let links = '<a href="index.html">Find a doctor</a>';
  if (user) {
    links += `
      <a href="dashboard.html">My dashboard</a>
      <span class="nav-user">${escapeHtml(user.first_name)} (${user.role})</span>
      <button class="btn btn-light btn-sm" id="logoutBtn">Log out</button>`;
  } else {
    links += `
      <a href="login.html">Log in</a>
      <a class="btn btn-sm" href="register.html">Register</a>`;
  }

  nav.className = 'navbar';
  nav.innerHTML = `
    <div class="container">
      <a href="index.html" class="brand"><span class="brand-icon">+</span> CareClinic</a>
      <nav class="nav-links">${links}</nav>
    </div>`;

  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) logoutBtn.addEventListener('click', logout);
}

// ---------- Small helpers ----------

// Always use this before putting user-typed text into innerHTML.
function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// "2026-12-07 15:00:00" -> Date (local time)
function parseSqlDate(value) {
  const [d, t = '00:00:00'] = value.split(' ');
  const [y, m, day] = d.split('-').map(Number);
  const [h, min] = t.split(':').map(Number);
  return new Date(y, m - 1, day, h, min);
}

function formatDate(value) {
  return parseSqlDate(value).toLocaleDateString('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  });
}

function formatTime(value) {
  return value.split(' ')[1].slice(0, 5);
}

function pad(n) {
  return String(n).padStart(2, '0');
}

// Date -> "2026-12-07"
function toYmd(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function initials(first, last) {
  return ((first || '')[0] || '') + ((last || '')[0] || '');
}

function statusBadge(status) {
  return `<span class="badge badge-${status}">${status}</span>`;
}

function money(value) {
  return `$${Number(value).toFixed(2)}`;
}

let toastTimer;
function showToast(message, isError = false) {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.className = isError ? 'show error' : 'show';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.className = ''; }, 3200);
}

function showAlert(element, message, type = 'error') {
  element.className = `alert alert-${type}`;
  element.textContent = message;
}

document.addEventListener('DOMContentLoaded', renderNavbar);
