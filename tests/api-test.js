// tests/api-test.js
// Calls all 10 APIs and checks the answers. Start the server first (npm start),
// then run:  npm test
// It needs the demo data from database/02_demo_data.sql.
// Safe to run many times: it registers a new test patient each run.

const BASE = process.env.API_URL || 'http://localhost:3000/api';
const PASSWORD = 'Password123';

let passed = 0;
let failed = 0;

function check(name, condition, extra) {
  if (condition) {
    passed++;
    console.log(`  PASS  ${name}`);
  } else {
    failed++;
    console.log(`  FAIL  ${name}`, extra !== undefined ? JSON.stringify(extra) : '');
  }
}

async function call(method, path, { token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Finds the first free 30-minute slot for a doctor, starting tomorrow.
async function findFreeSlot(doctorId) {
  for (let i = 1; i <= 60; i++) {
    const day = new Date();
    day.setDate(day.getDate() + i);
    const date = ymd(day);
    const { data } = await call('GET', `/doctors/${doctorId}/availability?date=${date}`);
    for (const period of data.hours) {
      let [h, m] = period.start_time.split(':').map(Number);
      const [endH, endM] = period.end_time.split(':').map(Number);
      while (h * 60 + m + 30 <= endH * 60 + endM) {
        const time = `${pad(h)}:${pad(m)}`;
        if (!data.booked.some((b) => b.start_time === time)) return `${date} ${time}`;
        m += 30;
        if (m >= 60) { h++; m -= 60; }
      }
    }
  }
  throw new Error('No free slot found');
}

// Finds a day of the week the doctor does NOT work.
async function findDayOff(doctorId) {
  const { data } = await call('GET', `/doctors/${doctorId}/availability`);
  for (let i = 1; i <= 7; i++) {
    const day = new Date();
    day.setDate(day.getDate() + i);
    const name = day.toLocaleDateString('en-US', { weekday: 'long' });
    if (!data.weekly.some((w) => w.day_of_week === name)) return `${ymd(day)} 10:00`;
  }
  return null;
}

async function main() {
  console.log(`Testing ${BASE}\n`);

  // ---- API 1: register ----
  console.log('API 1  POST /api/auth/register');
  const email = `test${Date.now()}@example.com`;
  let r = await call('POST', '/auth/register', {
    body: { first_name: 'Test', last_name: 'Patient', email, password: PASSWORD, gender: 'Female', phone: '+961 70 000 000' },
  });
  check('new patient is created (201)', r.status === 201, r);
  check('returns a token', typeof r.data?.token === 'string');
  check('role is patient', r.data?.user?.role === 'patient');
  const patientToken = r.data?.token;

  r = await call('POST', '/auth/register', { body: { first_name: 'X', last_name: 'Y', email, password: PASSWORD } });
  check('same email again is refused (409)', r.status === 409, r);
  r = await call('POST', '/auth/register', { body: { first_name: 'X', last_name: 'Y', email: 'bad-email', password: PASSWORD } });
  check('invalid email is refused (400)', r.status === 400, r);
  r = await call('POST', '/auth/register', { body: { first_name: 'X', last_name: 'Y', email: 'a@b.com', password: '123' } });
  check('short password is refused (400)', r.status === 400, r);

  // ---- API 2: login ----
  console.log('\nAPI 2  POST /api/auth/login');
  r = await call('POST', '/auth/login', { body: { email: 'layla.mrad@clinic.com', password: PASSWORD } });
  check('doctor can log in (200)', r.status === 200, r);
  check('doctor_id is returned', r.data?.user?.doctor_id === 8, r.data?.user);
  const doctorToken = r.data?.token;

  r = await call('POST', '/auth/login', { body: { email: 'admin@clinic.com', password: PASSWORD } });
  check('admin can log in (200)', r.status === 200 && r.data.user.role === 'admin', r);
  const adminToken = r.data?.token;

  r = await call('POST', '/auth/login', { body: { email: 'sara@example.com', password: PASSWORD } });
  const saraToken = r.data?.token;
  check('demo patient Sara can log in', r.status === 200, r);

  r = await call('POST', '/auth/login', { body: { email: 'sara@example.com', password: 'wrong-password' } });
  check('wrong password is refused (401)', r.status === 401, r);

  // ---- API 3: specialties ----
  console.log('\nAPI 3  GET /api/specialties');
  r = await call('GET', '/specialties');
  check('returns 8 specialties', r.status === 200 && r.data.length === 8, r.data?.length);
  check('each has a doctor_count', r.data?.every((s) => 'doctor_count' in s));

  // ---- API 4: doctors ----
  console.log('\nAPI 4  GET /api/doctors');
  r = await call('GET', '/doctors');
  check('returns all 8 doctors', r.status === 200 && r.data.length === 8, r.data?.length);
  check('no password hashes are leaked', !JSON.stringify(r.data).includes('password'));
  r = await call('GET', '/doctors?specialty_id=3');
  check('filter by specialty works', r.data.length === 1 && r.data[0].specialty_name === 'Cardiology', r.data);
  r = await call('GET', '/doctors?search=layla');
  check('search by name works', r.data.length === 1 && r.data[0].last_name === 'Mrad', r.data);

  // ---- API 5: availability ----
  console.log('\nAPI 5  GET /api/doctors/:id/availability');
  r = await call('GET', '/doctors/8/availability');
  check('weekly hours are returned', r.status === 200 && r.data.weekly.length === 6, r.data);
  r = await call('GET', '/doctors/999/availability');
  check('unknown doctor gives 404', r.status === 404, r);
  r = await call('GET', '/doctors/8/availability?date=2026-13-45');
  check('bad date gives 400', r.status === 400, r);

  // ---- API 7: book (before list so we have something new) ----
  console.log('\nAPI 7  POST /api/appointments');
  const slot = await findFreeSlot(8);
  r = await call('POST', '/appointments', { body: { doctor_id: 8, start_time: slot, reason: 'Test visit' } });
  check('booking without login gives 401', r.status === 401, r);

  r = await call('POST', '/appointments', { token: patientToken, body: { doctor_id: 8, start_time: slot, reason: 'Test visit' } });
  check(`patient books ${slot} (201)`, r.status === 201, r);
  check('new appointment is pending', r.data?.appointment?.status === 'pending');
  const apptId = r.data?.appointment?.appointment_id;

  r = await call('POST', '/appointments', { token: saraToken, body: { doctor_id: 8, start_time: slot } });
  check('same slot cannot be booked twice (409)', r.status === 409, r);

  const dayOff = await findDayOff(8);
  if (dayOff) {
    r = await call('POST', '/appointments', { token: patientToken, body: { doctor_id: 8, start_time: dayOff } });
    check('booking on the doctor\'s day off is refused (400)', r.status === 400, r);
  }
  r = await call('POST', '/appointments', { token: patientToken, body: { doctor_id: 8, start_time: '2020-01-06 09:00' } });
  check('booking in the past is refused (400)', r.status === 400, r);
  r = await call('POST', '/appointments', { token: doctorToken, body: { doctor_id: 8, start_time: slot } });
  check('a doctor cannot book (403)', r.status === 403, r);

  // ---- API 6: list ----
  console.log('\nAPI 6  GET /api/appointments');
  r = await call('GET', '/appointments', { token: patientToken });
  check('new patient sees exactly 1 appointment', r.status === 200 && r.data.length === 1, r.data?.length);
  r = await call('GET', '/appointments', { token: saraToken });
  check('Sara sees only her own appointments', r.data.every((a) => a.patient_first_name === 'Sara'));
  r = await call('GET', '/appointments', { token: doctorToken });
  check('doctor sees only their own appointments', r.data.every((a) => a.doctor_id === 8));
  check('doctor sees the new booking', r.data.some((a) => a.appointment_id === apptId));
  r = await call('GET', '/appointments', { token: adminToken });
  check('admin sees appointments of many doctors', new Set(r.data.map((a) => a.doctor_id)).size > 1);
  r = await call('GET', '/appointments?status=completed', { token: adminToken });
  check('status filter works', r.data.length > 0 && r.data.every((a) => a.status === 'completed'));

  // ---- API 8: status ----
  console.log('\nAPI 8  PATCH /api/appointments/:id/status');
  r = await call('PATCH', `/appointments/${apptId}/status`, { token: patientToken, body: { status: 'confirmed' } });
  check('patient cannot confirm (403)', r.status === 403, r);
  r = await call('PATCH', `/appointments/${apptId}/status`, { token: saraToken, body: { status: 'cancelled' } });
  check('another patient cannot cancel it (403)', r.status === 403, r);
  r = await call('PATCH', `/appointments/${apptId}/status`, { token: doctorToken, body: { status: 'completed' } });
  check('pending -> completed is not allowed (400)', r.status === 400, r);
  r = await call('PATCH', `/appointments/${apptId}/status`, { token: doctorToken, body: { status: 'confirmed' } });
  check('doctor confirms (200)', r.status === 200 && r.data.appointment.status === 'confirmed', r);

  // ---- API 9: medical record ----
  console.log('\nAPI 9  POST /api/appointments/:id/medical-record');
  const record = { diagnosis: 'Common cold', treatment: 'Rest and fluids', notes: 'Created by api-test.js' };
  r = await call('POST', `/appointments/${apptId}/medical-record`, { token: doctorToken, body: record });
  check('record before completion is refused (400)', r.status === 400, r);

  r = await call('PATCH', `/appointments/${apptId}/status`, { token: doctorToken, body: { status: 'completed' } });
  check('doctor completes the visit (200)', r.status === 200, r);

  r = await call('POST', `/appointments/${apptId}/medical-record`, { token: patientToken, body: record });
  check('patient cannot add a record (403)', r.status === 403, r);
  r = await call('POST', `/appointments/${apptId}/medical-record`, { token: doctorToken, body: record });
  check('doctor adds the record (201)', r.status === 201, r);
  r = await call('POST', `/appointments/${apptId}/medical-record`, { token: doctorToken, body: record });
  check('second record for same visit is refused (409)', r.status === 409, r);

  // ---- API 10: medical history ----
  console.log('\nAPI 10 GET /api/patients/me/medical-records');
  r = await call('GET', '/patients/me/medical-records', { token: patientToken });
  check('patient sees the new record', r.status === 200 && r.data.length === 1 && r.data[0].diagnosis === 'Common cold', r);
  r = await call('GET', '/patients/me/medical-records', { token: saraToken });
  check('Sara sees only her own history', r.status === 200 && r.data.every((x) => x.diagnosis !== 'Common cold'), r);
  r = await call('GET', '/patients/me/medical-records', { token: doctorToken });
  check('a doctor cannot use this route (403)', r.status === 403, r);

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error('\nTest run stopped:', err.message);
  console.error('Is the server running? Start it with "npm start" in another terminal.');
  process.exit(1);
});
