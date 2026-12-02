// public/js/book.js - booking page
// Uses API 5 (GET /api/doctors/:id/availability) and API 7 (POST /api/appointments)

const SLOT_MINUTES = 30;
const DAYS_AHEAD = 14;

const doctorId = new URLSearchParams(location.search).get('doctor');
let doctor = null;
let weekly = [];
let selectedDate = null; // "2026-12-07"
let selectedTime = null; // "09:30"

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
const toHhmm = (minutes) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
const dayName = (date) => date.toLocaleDateString('en-US', { weekday: 'long' });

async function loadDoctor() {
  if (!doctorId) {
    showPageError('No doctor selected. Please choose a doctor from the list.');
    return;
  }
  try {
    const data = await api('GET', `/doctors/${encodeURIComponent(doctorId)}/availability`);
    doctor = data.doctor;
    weekly = data.weekly;
    renderDoctor();
    renderDays();
  } catch (err) {
    showPageError(err.message);
  }
}

function showPageError(text) {
  document.getElementById('bookLayout').classList.add('hidden');
  showAlert(document.getElementById('pageError'), text);
}

function renderDoctor() {
  const hours = weekly.length
    ? weekly.map((w) => `<li><span>${w.day_of_week}</span><span>${w.start_time} - ${w.end_time}</span></li>`).join('')
    : '<li class="muted">No working hours set yet.</li>';

  document.getElementById('doctorInfo').innerHTML = `
    <div class="doctor-top">
      <div class="avatar">${escapeHtml(initials(doctor.first_name, doctor.last_name))}</div>
      <div>
        <h3>Dr. ${escapeHtml(doctor.first_name)} ${escapeHtml(doctor.last_name)}</h3>
        <span class="tag">${escapeHtml(doctor.specialty_name)}</span>
      </div>
    </div>
    <p class="small muted" style="margin:1rem 0 0">
      Fee: <strong>${money(doctor.consultation_fee)}</strong> &middot; Office ${escapeHtml(doctor.office_number || '-')}
    </p>
    <h3 class="small muted" style="margin-top:1.25rem">Weekly working hours</h3>
    <ul class="hours-list">${hours}</ul>`;
}

// Day buttons for the next 14 days. Days the doctor doesn't work are disabled.
function renderDays() {
  const box = document.getElementById('days');
  const workDays = new Set(weekly.map((w) => w.day_of_week));
  let html = '';

  for (let i = 0; i < DAYS_AHEAD; i++) {
    const date = new Date();
    date.setDate(date.getDate() + i);
    const works = workDays.has(dayName(date));
    html += `
      <button type="button" class="day" data-date="${toYmd(date)}" ${works ? '' : 'disabled title="Doctor not working"'}>
        <span class="dname">${date.toLocaleDateString('en-GB', { weekday: 'short' })}</span>
        <span class="dnum">${date.getDate()}</span>
        <span class="dname">${date.toLocaleDateString('en-GB', { month: 'short' })}</span>
      </button>`;
  }
  box.innerHTML = html;

  box.querySelectorAll('.day').forEach((btn) => {
    btn.addEventListener('click', () => {
      box.querySelectorAll('.day').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedDate = btn.dataset.date;
      selectedTime = null;
      updateSummary();
      loadSlots();
    });
  });

  // Pre-select the first working day.
  const first = box.querySelector('.day:not(:disabled)');
  if (first) first.click();
  else document.getElementById('slots').innerHTML =
    '<span class="muted small">This doctor has no working days in the next two weeks.</span>';
}

async function loadSlots() {
  const box = document.getElementById('slots');
  box.innerHTML = '<span class="muted small">Loading times...</span>';

  try {
    const data = await api('GET', `/doctors/${doctor.doctor_id}/availability?date=${selectedDate}`);
    const now = new Date();
    const isToday = selectedDate === toYmd(now);
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    let html = '';

    data.hours.forEach((period) => {
      for (let t = toMinutes(period.start_time); t + SLOT_MINUTES <= toMinutes(period.end_time); t += SLOT_MINUTES) {
        const slotEnd = t + SLOT_MINUTES;
        const booked = data.booked.some((b) => t < toMinutes(b.end_time) && slotEnd > toMinutes(b.start_time));
        const past = isToday && t <= nowMinutes;
        const time = toHhmm(t);
        html += `<button type="button" class="slot" data-time="${time}" ${booked || past ? 'disabled' : ''}>${time}</button>`;
      }
    });

    box.innerHTML = html || '<span class="muted small">No times on this day.</span>';
    box.querySelectorAll('.slot').forEach((btn) => {
      btn.addEventListener('click', () => {
        box.querySelectorAll('.slot').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        selectedTime = btn.dataset.time;
        updateSummary();
      });
    });
  } catch (err) {
    box.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
  }
}

function updateSummary() {
  const summary = document.getElementById('summary');
  const bookBtn = document.getElementById('bookBtn');
  if (selectedDate && selectedTime) {
    summary.classList.remove('hidden');
    summary.innerHTML = `You are booking <strong>Dr. ${escapeHtml(doctor.first_name)} ${escapeHtml(doctor.last_name)}</strong>
      on <strong>${formatDate(selectedDate + ' 00:00:00')}</strong> at <strong>${selectedTime}</strong>.`;
    bookBtn.disabled = false;
  } else {
    summary.classList.add('hidden');
    bookBtn.disabled = true;
  }
}

async function book(e) {
  e.preventDefault();
  const message = document.getElementById('message');
  const user = getUser();

  // Must be logged in as a patient to book.
  if (!user) {
    window.location.href = `login.html?next=${encodeURIComponent('book.html?doctor=' + doctor.doctor_id)}`;
    return;
  }
  if (user.role !== 'patient') {
    showAlert(message, 'Only patients can book appointments. Log in with a patient account.');
    return;
  }

  const bookBtn = document.getElementById('bookBtn');
  bookBtn.disabled = true;
  bookBtn.textContent = 'Booking...';
  try {
    const data = await api('POST', '/appointments', {
      doctor_id: doctor.doctor_id,
      start_time: `${selectedDate} ${selectedTime}`,
      reason: document.getElementById('reason').value.trim(),
    });
    message.className = 'alert alert-success';
    message.innerHTML = `${escapeHtml(data.message)} <a href="dashboard.html">See my appointments &rarr;</a>`;
    document.getElementById('reason').value = '';
    selectedTime = null;
    updateSummary();
    loadSlots();
  } catch (err) {
    if (err.status === 401) {
      window.location.href = `login.html?next=${encodeURIComponent('book.html?doctor=' + doctor.doctor_id)}`;
      return;
    }
    showAlert(message, err.message);
    selectedTime = null;
    updateSummary();
    loadSlots(); // the slot may have just been taken by someone else
  } finally {
    bookBtn.textContent = 'Confirm booking';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const user = getUser();
  if (user && user.role !== 'patient') {
    showAlert(document.getElementById('message'),
      `You are logged in as a ${user.role}. Only patients can book, but you can still view the schedule.`, 'info');
  }
  loadDoctor();
  document.getElementById('bookForm').addEventListener('submit', book);
});
