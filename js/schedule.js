const patientSelect = document.getElementById('patientSelect');
const eventForm = document.getElementById('eventForm');
const eventList = document.getElementById('eventList');
const selectedPatientLabel = document.getElementById('selectedPatientLabel');
const scheduleMessage = document.getElementById('scheduleMessage');

const sampleEvents = {
  1: [
    { name: 'Medication review', description: 'Review morning medication.', time: '09:30', days: ['Mon', 'Wed', 'Fri'] },
    { name: 'Care team check-in', description: 'Virtual status update.', time: '11:00', days: ['Tue'] }
  ],
  2: [
    { name: 'Routine checkup', description: 'Follow-up appointment.', time: '14:15', days: ['Thu'] }
  ]
};

function formatTime(time) {
  const [hourString, minute] = time.split(':');
  let hour = Number(hourString);
  const suffix = hour >= 12 ? 'PM' : 'AM';
  hour = hour % 12 || 12;
  return `${hour}:${minute} ${suffix}`;
}

function renderEvents(patientId) {
  eventList.innerHTML = '';

  if (!patientId) {
    selectedPatientLabel.textContent = 'No patient selected';
    eventList.innerHTML = '<div class="event-empty">Select a patient to view or add scheduled events.</div>';
    return;
  }

  const selectedOption = patientSelect.options[patientSelect.selectedIndex];
  selectedPatientLabel.textContent = selectedOption.dataset.name;

  const events = sampleEvents[patientId] || [];
  if (events.length === 0) {
    eventList.innerHTML = '<div class="event-empty">No events scheduled for this patient.</div>';
    return;
  }

  events.forEach((event) => {
    const row = document.createElement('article');
    row.className = 'event-row';

    const description = event.description || 'No description';
    const days = event.days.length ? event.days.join(', ') : 'Every day';

    row.innerHTML = `
      <span class="event-row-time">${formatTime(event.time)}</span>
      <span class="event-row-line"></span>
      <div class="event-details">
        <strong>${event.name}</strong>
        <span>${description}</span>
      </div>
      <span class="event-days">${days}</span>
    `;
    eventList.appendChild(row);
  });
}

patientSelect.addEventListener('change', () => {
  scheduleMessage.textContent = '';
  renderEvents(patientSelect.value);
});

eventForm.addEventListener('submit', (event) => {
  event.preventDefault();

  const patientId = patientSelect.value;
  if (!patientId) {
    scheduleMessage.textContent = 'Please select a patient first.';
    scheduleMessage.style.color = '#a33b35';
    patientSelect.focus();
    return;
  }

  const name = document.getElementById('eventName').value.trim();
  const description = document.getElementById('eventDescription').value.trim();
  const time = document.getElementById('eventTime').value;
  const days = Array.from(document.querySelectorAll('input[name="days"]:checked')).map((input) => input.value);

  if (!name || !time) {
    scheduleMessage.textContent = 'Enter an event name and time.';
    scheduleMessage.style.color = '#a33b35';
    return;
  }

  const newEvent = { name, description, time, days };
  sampleEvents[patientId] = [...(sampleEvents[patientId] || []), newEvent];

  renderEvents(patientId);
  eventForm.reset();
  scheduleMessage.textContent = 'Event added to the schedule.';
  scheduleMessage.style.color = '#23766d';
});
