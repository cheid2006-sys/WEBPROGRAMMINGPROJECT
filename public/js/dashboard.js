// public/js/dashboard.js - one dashboard that changes with the user's role
// Uses API 6  (GET   /api/appointments)
//      API 8  (PATCH /api/appointments/:id/status)
//      API 9  (POST  /api/appointments/:id/medical-record)
//      API 10 (GET   /api/patients/me/medical-records)

const user = requireAuth(); // redirects to login.html if not logged in
let appointments = [];
let records = [];
let currentTab = null;
let recordAppointment = null; // appointment the doctor is writing a record for

const ACTIVE = ['pending', 'confirmed'];
const byDateAsc = (a, b) => a.start_time.localeCompare(b.start_time);
const byDateDesc = (a, b) => b.start_time.localeCompare(a.start_time);

// ---------- Tabs for each role ----------
const TABS = {
  patient: [
    { id: 'upcoming', label: 'Upcoming', filter: (a) => ACTIVE.includes(a.status), sort: byDateAsc },
    { id: 'past', label: 'Past & cancelled', filter: (a) => !ACTIVE.includes(a.status), sort: byDateDesc },
    { id: 'records', label: 'Medical history', custom: renderRecords },
  ],
  doctor: [
    { id: 'pending', label: 'Requests', filter: (a) => a.status === 'pending', sort: byDateAsc },
    { id: 'confirmed', label: 'Confirmed', filter: (a) => a.status === 'confirmed', sort: byDateAsc },
    { id: 'completed', label: 'Completed', filter: (a) => a.status === 'completed', sort: byDateDesc },
    { id: 'all', label: 'All', filter: () => true, sort: byDateDesc },
  ],
  admin: [
    { id: 'all', label: 'All', filter: () => true, sort: byDateDesc },
    { id: 'pending', label: 'Pending', filter: (a) => a.status === 'pending', sort: byDateAsc },
    { id: 'confirmed', label: 'Confirmed', filter: (a) => a.status === 'confirmed', sort: byDateAsc },
    { id: 'completed', label: 'Completed', filter: (a) => a.status === 'completed', sort: byDateDesc },
    { id: 'closed', label: 'Cancelled / rejected', filter: (a) => ['cancelled', 'rejected'].includes(a.status), sort: byDateDesc },
  ],
};

// ---------- Buttons each role gets for each status ----------
function actionsFor(a) {
  const btn = (action, label, style = '') =>
    `<button class="btn btn-sm ${style}" data-action="${action}" data-id="${a.appointment_id}">${label}</button>`;

  if (user.role === 'patient') {
    return ACTIVE.includes(a.status) ? btn('cancelled', 'Cancel', 'btn-light') : '';
  }

  let html = '';
  if (a.status === 'pending') {
    html += btn('confirmed', 'Confirm') + btn('rejected', 'Reject', 'btn-danger');
    if (user.role === 'admin') html += btn('cancelled', 'Cancel', 'btn-light');
  } else if (a.status === 'confirmed') {
    html += btn('completed', 'Complete') + btn('cancelled', 'Cancel', 'btn-light');
  } else if (a.status === 'completed' && !a.record_id && user.role === 'doctor') {
    html += btn('record', 'Add record', 'btn-outline');
  }
  return html;
}

// ---------- Stats boxes ----------
function renderStats() {
  const count = (fn) => appointments.filter(fn).length;
  let stats;

  if (user.role === 'patient') {
    stats = [
      ['Upcoming', count((a) => ACTIVE.includes(a.status))],
      ['Waiting for confirmation', count((a) => a.status === 'pending')],
      ['Completed visits', count((a) => a.status === 'completed')],
      ['Medical records', records.length],
    ];
  } else if (user.role === 'doctor') {
    stats = [
      ['New requests', count((a) => a.status === 'pending')],
      ['Confirmed', count((a) => a.status === 'confirmed')],
      ['Completed', count((a) => a.status === 'completed')],
      ['Missing records', count((a) => a.status === 'completed' && !a.record_id)],
    ];
  } else {
    stats = [
      ['Total appointments', appointments.length],
      ['Pending', count((a) => a.status === 'pending')],
      ['Confirmed', count((a) => a.status === 'confirmed')],
      ['Completed', count((a) => a.status === 'completed')],
      ['Cancelled / rejected', count((a) => ['cancelled', 'rejected'].includes(a.status))],
    ];
  }

  document.getElementById('stats').innerHTML = stats
    .map(([label, num]) => `<div class="stat"><div class="num">${num}</div><div class="lbl">${label}</div></div>`)
    .join('');
}

function renderTabs() {
  const tabs = TABS[user.role];
  document.getElementById('tabs').innerHTML = tabs
    .map((t) => {
      const n = t.custom ? records.length : appointments.filter(t.filter).length;
      return `<button class="tab ${t.id === currentTab ? 'active' : ''}" data-tab="${t.id}">${t.label} (${n})</button>`;
    })
    .join('');
}

// ---------- Appointment table ----------
function renderTable(list) {
  if (!list.length) return '<div class="empty">No appointments here.</div>';

  const showPatient = user.role !== 'patient';
  const showDoctor = user.role !== 'doctor';

  const rows = list.map((a) => `
    <tr>
      <td><strong>${formatDate(a.start_time)}</strong><br>
          <span class="muted small">${formatTime(a.start_time)} - ${formatTime(a.end_time)}</span></td>
      ${showPatient ? `<td>${escapeHtml(a.patient_first_name)} ${escapeHtml(a.patient_last_name)}
          <br><span class="muted small">${escapeHtml(a.patient_phone || '')}</span></td>` : ''}
      ${showDoctor ? `<td>Dr. ${escapeHtml(a.doctor_first_name)} ${escapeHtml(a.doctor_last_name)}
          <br><span class="muted small">${escapeHtml(a.specialty_name)} &middot; Office ${escapeHtml(a.office_number || '-')}</span></td>` : ''}
      <td>${escapeHtml(a.reason || '-')}
          ${a.diagnosis ? `<br><span class="muted small">Diagnosis: ${escapeHtml(a.diagnosis)}</span>` : ''}</td>
      <td>${statusBadge(a.status)}</td>
      <td><div class="actions">${actionsFor(a)}</div></td>
    </tr>`).join('');

  return `
    <div class="table-wrap">
      <table>
        <thead><tr>
          <th>When</th>
          ${showPatient ? '<th>Patient</th>' : ''}
          ${showDoctor ? '<th>Doctor</th>' : ''}
          <th>Reason</th><th>Status</th><th></th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

// ---------- Medical history (patients) ----------
function renderRecords() {
  if (!records.length) {
    return '<div class="empty">No medical records yet. They appear here after a completed visit.</div>';
  }
  return `<div class="grid">${records.map((r) => `
    <article class="card record">
      <h3>${formatDate(r.visit_date)} &middot; Dr. ${escapeHtml(r.doctor_first_name)} ${escapeHtml(r.doctor_last_name)}</h3>
      <span class="tag">${escapeHtml(r.specialty_name)}</span>
      <dl>
        <dt>Reason</dt><dd>${escapeHtml(r.reason || '-')}</dd>
        <dt>Diagnosis</dt><dd>${escapeHtml(r.diagnosis || '-')}</dd>
        <dt>Treatment</dt><dd>${escapeHtml(r.treatment || '-')}</dd>
        <dt>Notes</dt><dd>${escapeHtml(r.notes || '-')}</dd>
      </dl>
    </article>`).join('')}</div>`;
}

function renderContent() {
  const tab = TABS[user.role].find((t) => t.id === currentTab);
  const content = document.getElementById('content');
  content.innerHTML = tab.custom
    ? tab.custom()
    : renderTable(appointments.filter(tab.filter).sort(tab.sort));
}

function renderAll() {
  renderStats();
  renderTabs();
  renderContent();
}

// ---------- Loading data ----------
async function loadData() {
  try {
    const requests = [api('GET', '/appointments')];
    if (user.role === 'patient') requests.push(api('GET', '/patients/me/medical-records'));
    const [appts, recs] = await Promise.all(requests);
    appointments = appts;
    records = recs || [];
    renderAll();
  } catch (err) {
    if (err.status === 401) return requireAuth();
    document.getElementById('content').innerHTML =
      `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
  }
}

// ---------- Changing status ----------
const CONFIRM_TEXT = {
  cancelled: 'Cancel this appointment?',
  rejected: 'Reject this appointment request?',
  completed: 'Mark this visit as completed?',
};

async function changeStatus(id, status) {
  if (CONFIRM_TEXT[status] && !confirm(CONFIRM_TEXT[status])) return;
  try {
    const data = await api('PATCH', `/appointments/${id}/status`, { status });
    showToast(data.message);
    await loadData();
    // After completing a visit, a doctor usually writes the record next.
    if (status === 'completed' && user.role === 'doctor') {
      openRecordModal(appointments.find((a) => a.appointment_id === id));
    }
  } catch (err) {
    showToast(err.message, true);
  }
}

// ---------- Medical record modal (doctors) ----------
function openRecordModal(appt) {
  if (!appt) return;
  recordAppointment = appt;
  document.getElementById('recordForm').reset();
  document.getElementById('recordMessage').className = 'hidden';
  document.getElementById('recordFor').textContent =
    `${appt.patient_first_name} ${appt.patient_last_name} - ${formatDate(appt.start_time)} at ${formatTime(appt.start_time)}`;
  document.getElementById('recordModal').classList.remove('hidden');
  document.getElementById('diagnosis').focus();
}

function closeRecordModal() {
  document.getElementById('recordModal').classList.add('hidden');
  recordAppointment = null;
}

async function saveRecord(e) {
  e.preventDefault();
  const diagnosis = document.getElementById('diagnosis').value.trim();
  const msg = document.getElementById('recordMessage');
  if (!diagnosis) {
    showAlert(msg, 'Diagnosis is required.');
    return;
  }
  const saveBtn = document.getElementById('recordSave');
  saveBtn.disabled = true;
  try {
    await api('POST', `/appointments/${recordAppointment.appointment_id}/medical-record`, {
      diagnosis,
      treatment: document.getElementById('treatment').value.trim(),
      notes: document.getElementById('notes').value.trim(),
    });
    closeRecordModal();
    showToast('Medical record saved.');
    loadData();
  } catch (err) {
    showAlert(msg, err.message);
  } finally {
    saveBtn.disabled = false;
  }
}

// ---------- Start ----------
document.addEventListener('DOMContentLoaded', () => {
  if (!user) return;

  const titles = {
    patient: ['Your appointments and medical history.', true],
    doctor: ['Manage appointment requests and write medical records.', false],
    admin: ['Overview of every appointment in the clinic.', false],
  };
  const prefix = user.role === 'doctor' ? 'Dr. ' : '';
  document.getElementById('greeting').textContent = `Hello, ${prefix}${user.first_name}`;
  document.getElementById('subtitle').textContent = titles[user.role][0];
  if (titles[user.role][1]) document.getElementById('newBookingBtn').classList.remove('hidden');

  currentTab = TABS[user.role][0].id;

  document.getElementById('tabs').addEventListener('click', (e) => {
    const tab = e.target.closest('.tab');
    if (!tab) return;
    currentTab = tab.dataset.tab;
    renderTabs();
    renderContent();
  });

  // One click listener for every action button in the table.
  document.getElementById('content').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    if (btn.dataset.action === 'record') {
      openRecordModal(appointments.find((a) => a.appointment_id === id));
    } else {
      changeStatus(id, btn.dataset.action);
    }
  });

  document.getElementById('recordForm').addEventListener('submit', saveRecord);
  document.getElementById('recordCancel').addEventListener('click', closeRecordModal);

  loadData();
});
