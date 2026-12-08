const API_BASE_URL = '/api/medications';
const patientSelect = document.getElementById('patientSelect');
const medicationForm = document.getElementById('medicationForm');
const medicationList = document.getElementById('medicationList');
const selectedPatientLabel = document.getElementById('selectedPatientLabel');
const medicationMessage = document.getElementById('medicationMessage');
const patientPicker = patientSelect.closest('.patient-select');
const medicationFormCard = medicationForm.closest('.event-form-card');
const medicationListCard = medicationList.closest('.event-list-card');
const currentUserId = localStorage.getItem('bubamedPersonId');
const roleCode = Number(localStorage.getItem('bubamedRoleCode'));
const canManageMedication = Boolean(currentUserId) && Number.isFinite(roleCode) && roleCode >= 101;

if (!canManageMedication) {
  patientPicker.hidden = true;
  medicationFormCard.hidden = true;
  medicationListCard.style.gridColumn = '1 / -1';
}

function showMessage(text, error = false) {
  medicationMessage.textContent = text;
  medicationMessage.style.color = error ? '#a33b35' : '#23766d';
}

function setPatientPlaceholder(text) {
  const option = document.createElement('option');
  option.value = '';
  option.textContent = text;
  patientSelect.replaceChildren(option);
}

function renderMedications(records) {
  medicationList.replaceChildren();

  if (records.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'event-empty';
    empty.textContent = 'No medications recorded for this patient.';
    medicationList.appendChild(empty);
    return;
  }

  records.forEach((record) => {
    const row = document.createElement('article');
    row.className = 'medication-row';

    const icon = document.createElement('span');
    icon.className = 'medication-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = 'Rx';

    const details = document.createElement('div');
    details.className = 'medication-details';

    const name = document.createElement('strong');
    name.textContent = record.MedicationName;

    const timestamp = document.createElement('span');
    const administrationTime = new Date(record.AdministrationTime);
    timestamp.textContent = Number.isNaN(administrationTime.getTime())
      ? String(record.AdministrationTime)
      : administrationTime.toLocaleString();

    const amount = document.createElement('span');
    amount.className = 'medication-amount';
    amount.textContent = record.AmountGiven;

    details.append(name, timestamp);
    row.append(icon, details, amount);
    medicationList.appendChild(row);
  });
}

async function loadMedications(patientId) {
  const selectedOption = patientSelect.options[patientSelect.selectedIndex];
  selectedPatientLabel.textContent = canManageMedication
    ? selectedOption?.textContent || 'No patient selected'
    : 'My medications';

  if (!patientId) {
    selectedPatientLabel.textContent = canManageMedication ? 'No patient selected' : 'My medications';
    const empty = document.createElement('div');
    empty.className = 'event-empty';
    empty.textContent = canManageMedication
      ? 'Select a patient to view or add medications.'
      : 'No medications recorded for your account.';
    medicationList.replaceChildren(empty);
    return;
  }

  const loading = document.createElement('div');
  loading.className = 'event-empty';
  loading.textContent = 'Loading medication records...';
  medicationList.replaceChildren(loading);

  try {
    const query = new URLSearchParams({ viewerId: currentUserId });
    const response = await fetch(
      `${API_BASE_URL}/${encodeURIComponent(patientId)}?${query.toString()}`
    );
    const records = await response.json();
    if (!response.ok) {
      throw new Error(records.error || 'Unable to load medication records.');
    }
    if (canManageMedication && patientSelect.value !== patientId) {
      return;
    }
    renderMedications(records);
  } catch (error) {
    showMessage(error instanceof Error ? error.message : 'Unable to load medication records.', true);
    medicationList.replaceChildren();
  }
}

patientSelect.addEventListener('change', () => {
  medicationMessage.textContent = '';
  loadMedications(patientSelect.value);
});

medicationForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const patientId = patientSelect.value;
  if (!patientId) {
    showMessage('Please select a patient first.', true);
    patientSelect.focus();
    return;
  }

  const nurseId = currentUserId;
  if (!nurseId || !canManageMedication) {
    showMessage('Sign in with a nurse account or higher to record medication.', true);
    return;
  }

  const name = document.getElementById('medicationName').value.trim();
  const amount = document.getElementById('medicationAmount').value;
  const unit = document.getElementById('medicationUnit').value;
  if (!name || !amount) {
    showMessage('Enter a medication name and amount.', true);
    return;
  }

  const submitButton = medicationForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  showMessage('Saving medication...');

  try {
    const response = await fetch(`${API_BASE_URL}/${encodeURIComponent(patientId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        MedicationName: name,
        Amount: amount,
        AmountUnit: unit,
        NurseID: nurseId
      })
    });
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || 'Unable to save the medication record.');
    }

    medicationForm.reset();
    await loadMedications(patientId);
    showMessage('Medication added successfully.');
  } catch (error) {
    showMessage(error instanceof Error ? error.message : 'Unable to save the medication record.', true);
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
  showMessage('Sign in to view medication records.', true);
} else if (canManageMedication) {
  loadPatients();
} else {
  loadMedications(currentUserId);
}
