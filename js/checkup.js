const patientSelect = document.getElementById('patientSelect');
const checkupForm = document.getElementById('checkupForm');
const checkupList = document.getElementById('checkupList');
const selectedPatientLabel = document.getElementById('selectedPatientLabel');
const checkupMessage = document.getElementById('checkupMessage');

const checkupRecords = {
  1: [{ bloodSugar: '98', weight: '165' }],
  2: [{ bloodSugar: '112', weight: '142' }]
};

function renderCheckups(patientId) {
  checkupList.innerHTML = '';

  if (!patientId) {
    selectedPatientLabel.textContent = 'No patient selected';
    checkupList.innerHTML = '<div class="event-empty">Select a patient to view or add checkup records.</div>';
    return;
  }

  const selectedOption = patientSelect.options[patientSelect.selectedIndex];
  selectedPatientLabel.textContent = selectedOption.dataset.name;

  const records = checkupRecords[patientId] || [];
  if (records.length === 0) {
    checkupList.innerHTML = '<div class="event-empty">No checkup records for this patient.</div>';
    return;
  }

  records.forEach((record) => {
    const row = document.createElement('article');
    row.className = 'checkup-row';
    row.innerHTML = `
      <span class="checkup-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10Z"/><path d="M8 12h2l1-3 2 6 1-3h2"/></svg>
      </span>
      <div class="checkup-details">
        <strong>Checkup record</strong>
        <span>Patient vitals</span>
      </div>
      <span class="checkup-values">${record.bloodSugar} mg/dL · ${record.weight} lbs</span>
    `;
    checkupList.appendChild(row);
  });
}

patientSelect.addEventListener('change', () => {
  checkupMessage.textContent = '';
  renderCheckups(patientSelect.value);
});

checkupForm.addEventListener('submit', (event) => {
  event.preventDefault();

  const patientId = patientSelect.value;
  if (!patientId) {
    checkupMessage.textContent = 'Please select a patient first.';
    checkupMessage.style.color = '#a33b35';
    patientSelect.focus();
    return;
  }

  const bloodSugar = document.getElementById('bloodSugar').value;
  const weight = document.getElementById('weight').value;

  if (!bloodSugar || !weight) {
    checkupMessage.textContent = 'Enter both blood sugar and weight.';
    checkupMessage.style.color = '#a33b35';
    return;
  }

  checkupRecords[patientId] = [
    ...(checkupRecords[patientId] || []),
    { bloodSugar, weight }
  ];

  renderCheckups(patientId);
  checkupForm.reset();
  checkupMessage.textContent = 'Checkup saved successfully.';
  checkupMessage.style.color = '#23766d';
});
