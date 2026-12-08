const patientSelect = document.getElementById('patientSelect');
const medicationForm = document.getElementById('medicationForm');
const medicationList = document.getElementById('medicationList');
const selectedPatientLabel = document.getElementById('selectedPatientLabel');
const medicationMessage = document.getElementById('medicationMessage');

const medicationRecords = {
  1: [
    { name: 'Lisinopril', amount: '10', unit: 'milligrams' },
    { name: 'Vitamin D', amount: '1', unit: 'tablets' }
  ],
  2: [{ name: 'Metformin', amount: '500', unit: 'milligrams' }]
};

function unitLabel(unit) {
  if (unit === 'milligrams') return 'mg';
  if (unit === 'tablets') return 'tablets';
  return 'pills';
}

function renderMedications(patientId) {
  medicationList.innerHTML = '';

  if (!patientId) {
    selectedPatientLabel.textContent = 'No patient selected';
    medicationList.innerHTML = '<div class="event-empty">Select a patient to view or add medications.</div>';
    return;
  }

  const selectedOption = patientSelect.options[patientSelect.selectedIndex];
  selectedPatientLabel.textContent = selectedOption.dataset.name;

  const records = medicationRecords[patientId] || [];
  if (records.length === 0) {
    medicationList.innerHTML = '<div class="event-empty">No medications recorded for this patient.</div>';
    return;
  }

  records.forEach((record) => {
    const row = document.createElement('article');
    row.className = 'medication-row';
    row.innerHTML = `
      <span class="medication-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m10.5 4.5 9 9a4 4 0 0 1-5.7 5.7l-9-9a4 4 0 1 1 5.7-5.7Z"/><path d="m8 7 9 9"/></svg>
      </span>
      <div class="medication-details">
        <strong>${record.name}</strong>
        <span>Medication record</span>
      </div>
      <span class="medication-amount">${record.amount} ${unitLabel(record.unit)}</span>
    `;
    medicationList.appendChild(row);
  });
}

patientSelect.addEventListener('change', () => {
  medicationMessage.textContent = '';
  renderMedications(patientSelect.value);
});

medicationForm.addEventListener('submit', (event) => {
  event.preventDefault();

  const patientId = patientSelect.value;
  if (!patientId) {
    medicationMessage.textContent = 'Please select a patient first.';
    medicationMessage.style.color = '#a33b35';
    patientSelect.focus();
    return;
  }

  const name = document.getElementById('medicationName').value.trim();
  const amount = document.getElementById('medicationAmount').value;
  const unit = document.getElementById('medicationUnit').value;

  if (!name || !amount) {
    medicationMessage.textContent = 'Enter a medication name and amount.';
    medicationMessage.style.color = '#a33b35';
    return;
  }

  medicationRecords[patientId] = [
    ...(medicationRecords[patientId] || []),
    { name, amount, unit }
  ];

  renderMedications(patientId);
  medicationForm.reset();
  medicationMessage.textContent = 'Medication added successfully.';
  medicationMessage.style.color = '#23766d';
});
