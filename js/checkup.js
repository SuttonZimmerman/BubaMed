const API_BASE_URL = '/api/checkups';
const patientSelect = document.getElementById('patientSelect');
const checkupForm = document.getElementById('checkupForm');
const checkupList = document.getElementById('checkupList');
const selectedPatientLabel = document.getElementById('selectedPatientLabel');
const checkupMessage = document.getElementById('checkupMessage');
const patientPicker = patientSelect.closest('.patient-select');
const checkupFormCard = checkupForm.closest('.event-form-card');
const checkupListCard = checkupList.closest('.event-list-card');
const currentUserId = localStorage.getItem('bubamedPersonId');
const roleCode = Number(localStorage.getItem('bubamedRoleCode'));
const canManageCheckups = Boolean(currentUserId) && Number.isFinite(roleCode) && roleCode >= 101;

if (!canManageCheckups) {
  patientPicker.hidden = true;
  checkupFormCard.hidden = true;
  checkupListCard.style.gridColumn = '1 / -1';
}

function showMessage(text, error = false) {
  checkupMessage.textContent = text;
  checkupMessage.style.color = error ? '#a33b35' : '#23766d';
}

function setPatientPlaceholder(text) {
  const option = document.createElement('option');
  option.value = '';
  option.textContent = text;
  patientSelect.replaceChildren(option);
}

function renderCheckups(records) {
  checkupList.replaceChildren();

  if (records.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'event-empty';
    empty.textContent = 'No checkup records for this patient.';
    checkupList.appendChild(empty);
    return;
  }

  records.forEach((record) => {
    const row = document.createElement('article');
    row.className = 'checkup-row';

    const icon = document.createElement('span');
    icon.className = 'checkup-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10Z"/><path d="M8 12h2l1-3 2 6 1-3h2"/></svg>';

    const details = document.createElement('div');
    details.className = 'checkup-details';

    const title = document.createElement('strong');
    title.textContent = 'Checkup record';

    const date = document.createElement('span');
    date.textContent = record.RecordedAt ? `Recorded ${record.RecordedAt}` : 'Recorded date unavailable';

    const values = document.createElement('span');
    values.className = 'checkup-values';
    values.textContent = `${record.BloodSugarLevel} mg/dL · ${record.Weight} lbs`;

    details.append(title, date);
    row.append(icon, details, values);
    checkupList.appendChild(row);
  });
}

async function loadCheckups(patientId) {
  const selectedOption = patientSelect.options[patientSelect.selectedIndex];
  selectedPatientLabel.textContent = canManageCheckups
    ? selectedOption?.textContent || 'No patient selected'
    : 'My records';

  if (!patientId) {
    selectedPatientLabel.textContent = canManageCheckups ? 'No patient selected' : 'My records';
    const empty = document.createElement('div');
    empty.className = 'event-empty';
    empty.textContent = canManageCheckups
      ? 'Select a patient to view checkup records.'
      : 'No checkup records for your account.';
    checkupList.replaceChildren(empty);
    return;
  }

  const loading = document.createElement('div');
  loading.className = 'event-empty';
  loading.textContent = 'Loading checkup records...';
  checkupList.replaceChildren(loading);

  try {
    const query = new URLSearchParams({ viewerId: currentUserId });
    const response = await fetch(
      `${API_BASE_URL}/${encodeURIComponent(patientId)}?${query.toString()}`
    );
    const records = await response.json();
    if (!response.ok) {
      throw new Error(records.error || 'Unable to load checkup records.');
    }
    if (canManageCheckups && patientSelect.value !== patientId) {
      return;
    }
    renderCheckups(records);
  } catch (error) {
    showMessage(error instanceof Error ? error.message : 'Unable to load checkup records.', true);
    checkupList.replaceChildren();
  }
}

patientSelect.addEventListener('change', () => {
  checkupMessage.textContent = '';
  loadCheckups(patientSelect.value);
});

checkupForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const patientId = patientSelect.value;
  if (!patientId) {
    checkupMessage.textContent = 'Please select a patient first.';
    checkupMessage.style.color = '#a33b35';
    patientSelect.focus();
    return;
  }

  if (!currentUserId || !canManageCheckups) {
    showMessage('Sign in with a nurse account or higher to record checkups.', true);
    return;
  }

  const bloodSugarLevel = document.getElementById('bloodSugar').value;
  const weight = document.getElementById('weight').value;

  if (!bloodSugarLevel || !weight) {
    showMessage('Enter both blood sugar and weight.', true);
    return;
  }

  const submitButton = checkupForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  showMessage('Saving checkup...');

  try {
    const response = await fetch(`${API_BASE_URL}/${encodeURIComponent(patientId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        NurseID: currentUserId,
        BloodSugarLevel: bloodSugarLevel,
        Weight: weight
      })
    });
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || 'Unable to save the checkup record.');
    }

    checkupForm.reset();
    await loadCheckups(patientId);
    showMessage('Checkup saved successfully.');
  } catch (error) {
    showMessage(error instanceof Error ? error.message : 'Unable to save the checkup record.', true);
  } finally {
    submitButton.disabled = false;
  }
});

async function loadPatients() {
  setPatientPlaceholder('Loading patients...');
  patientSelect.disabled = true;

  try {
    const query = new URLSearchParams({ viewerId: currentUserId });
    const response = await fetch(`${API_BASE_URL}/patients?${query.toString()}`);
    const patients = await response.json();
    if (!response.ok) {
      throw new Error(patients.error || 'Unable to load patients.');
    }

    setPatientPlaceholder(patients.length ? 'Choose a patient' : 'No patients found');
    patients.forEach((patient) => {
      const option = document.createElement('option');
      option.value = patient.PersonID;
      option.textContent = patient.Name;
      patientSelect.appendChild(option);
    });
  } catch (error) {
    setPatientPlaceholder('Could not load patients');
    showMessage(error instanceof Error ? error.message : 'Unable to load patients.', true);
  } finally {
    patientSelect.disabled = false;
  }
}

if (!currentUserId) {
  showMessage('Sign in to view checkup records.', true);
} else if (canManageCheckups) {
  loadPatients();
} else {
  loadCheckups(currentUserId);
}
