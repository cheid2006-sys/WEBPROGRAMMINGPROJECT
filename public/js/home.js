// public/js/home.js - home page: specialties + doctor list
// Uses API 3 (GET /api/specialties) and API 4 (GET /api/doctors)

let selectedSpecialty = null; // { specialty_id, specialty_name } or null for "All"
let searchTimer;

async function loadSpecialties() {
  const box = document.getElementById('specialties');
  try {
    const specialties = await api('GET', '/specialties');
    const total = specialties.reduce((sum, s) => sum + Number(s.doctor_count), 0);

    box.innerHTML =
      `<button class="chip active" data-id="">All <span class="count">${total}</span></button>` +
      specialties.map((s) => `
        <button class="chip" data-id="${s.specialty_id}" data-name="${escapeHtml(s.specialty_name)}"
                title="${escapeHtml(s.description || '')}">
          ${escapeHtml(s.specialty_name)} <span class="count">${s.doctor_count}</span>
        </button>`).join('');

    box.querySelectorAll('.chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        box.querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        selectedSpecialty = chip.dataset.id
          ? { specialty_id: chip.dataset.id, specialty_name: chip.dataset.name }
          : null;
        loadDoctors();
      });
    });
  } catch (err) {
    box.innerHTML = `<div class="alert alert-error">Could not load specialties: ${escapeHtml(err.message)}</div>`;
  }
}

async function loadDoctors() {
  const list = document.getElementById('doctorList');
  const search = document.getElementById('search').value.trim();

  const params = new URLSearchParams();
  if (selectedSpecialty) params.set('specialty_id', selectedSpecialty.specialty_id);
  if (search) params.set('search', search);

  document.getElementById('doctorsTitle').textContent =
    selectedSpecialty ? `${selectedSpecialty.specialty_name} doctors` : 'All doctors';

  try {
    const doctors = await api('GET', `/doctors?${params}`);
    document.getElementById('doctorsCount').textContent =
      `${doctors.length} doctor${doctors.length === 1 ? '' : 's'} available`;

    if (!doctors.length) {
      list.innerHTML = '<div class="card empty">No doctors match your search.</div>';
      return;
    }

    list.innerHTML = doctors.map((d) => `
      <article class="card doctor-card">
        <div class="doctor-top">
          <div class="avatar">${escapeHtml(initials(d.first_name, d.last_name))}</div>
          <div>
            <h3>Dr. ${escapeHtml(d.first_name)} ${escapeHtml(d.last_name)}</h3>
            <span class="tag">${escapeHtml(d.specialty_name)}</span>
          </div>
        </div>
        <div class="doctor-meta">
          <span>${escapeHtml(d.qualification || '')}</span>
          <span>${d.years_experience} years experience</span>
          <span>Office ${escapeHtml(d.office_number || '-')}</span>
        </div>
        <p class="bio">${escapeHtml(d.bio || '')}</p>
        <div class="section-head" style="margin:0">
          <strong>${money(d.consultation_fee)} <span class="muted small">/ visit</span></strong>
          <a class="btn btn-sm" href="book.html?doctor=${d.doctor_id}">Book appointment</a>
        </div>
      </article>`).join('');
  } catch (err) {
    list.innerHTML = `<div class="alert alert-error">Could not load doctors: ${escapeHtml(err.message)}</div>`;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  loadSpecialties();
  loadDoctors();

  // Wait until the user stops typing for 300 ms before searching.
  document.getElementById('search').addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(loadDoctors, 300);
  });
});
