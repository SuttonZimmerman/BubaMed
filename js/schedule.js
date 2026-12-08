const API_BASE_URL = '/api/schedules';
const patientSelect = document.getElementById('patientSelect');
const eventForm = document.getElementById('eventForm');
const eventList = document.getElementById('eventList');
const selectedPatientLabel = document.getElementById('selectedPatientLabel');
const scheduleMessage = document.getElementById('scheduleMessage');
const patientPicker = patientSelect.closest('.patient-select');
const eventFormCard = eventForm.closest('.event-form-card');
const eventListCard = eventList.closest('.event-list-card');
const pageTitle = document.getElementById('schedulePageTitle');
const pageDescription = document.getElementById('schedulePageDescription');
const recipientLabel = patientPicker.querySelector('label');
const currentUserId = localStorage.getItem('bubamedPersonId');
const roleCode = Number(localStorage.getItem('bubamedRoleCode'));
const isAdministrator = Boolean(currentUserId) && Number.isFinite(roleCode) && roleCode >= 199;
const isNurse = Boolean(currentUserId) && roleCode === 101;
const isPatient = Boolean(currentUserId) && roleCode === 100;
const canAddSchedule = isAdministrator || isNurse;

if (isNurse) {
  patientPicker.style.display = 'none';
  pageTitle.textContent = 'My schedule';
  pageDescription.textContent = 'View your schedule and add events for yourself.';
} else if (isPatient || !canAddSchedule) {
  patientPicker.style.display = 'none';
  eventFormCard.style.display = 'none';
  eventListCard.style.gridColumn = '1 / -1';
  pageTitle.textContent = isPatient ? 'My schedule' : 'Schedule';
  pageDescription.textContent = isPatient
    ? 'View your scheduled events.'
    : 'Sign in with a patient, nurse, or administrator account to view schedules.';
} else {
  recipientLabel.textContent = 'Select patient or nurse';
  pageTitle.textContent = 'Manage schedules';
  pageDescription.textContent = 'Add events to patient or nurse schedules.';
}

function showMessage(text, error = false) {
  scheduleMessage.textContent = text;
  scheduleMessage.style.color = error ? '#a33b35' : '#23766d';
}

function setRecipientPlaceholder(text) {
  const option = document.createElement('option');
  option.value = '';
  option.textContent = text;
  patientSelect.replaceChildren(option);
}

function formatTime(time) {
  const [hourString, minute] = time.split(':');
  let hour = Number(hourString);
  const suffix = hour >= 12 ? 'PM' : 'AM';
  hour = hour % 12 || 12;
  return `${hour}:${minute} ${suffix}`;
}

function getRecipientId() {
  if (isAdministrator) {
    return patientSelect.value;
  }
  return isNurse ? currentUserId : '';
}

function renderEvents(events) {
  eventList.replaceChildren();

  if (events.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'event-empty';
    empty.textContent = 'No events scheduled for this schedule.';
    eventList.appendChild(empty);
    return;
  }

  events.forEach((event) => {
    const row = document.createElement('article');
    row.className = 'event-row';

    const time = document.createElement('span');
    time.className = 'event-row-time';
    time.textContent = formatTime(event.EventTime);

    const line = document.createElement('span');
    line.className = 'event-row-line';

    const details = document.createElement('div');
    details.className = 'event-details';

    const name = document.createElement('strong');
    name.textContent = event.EventName;

    const description = document.createElement('span');
    description.textContent = event.EventDescription || 'No description';

    const days = document.createElement('span');
    days.className = 'event-days';
    days.textContent = event.DaysRepeated || 'Every day';

    details.append(name, description);
    row.append(time, line, details, days);
    eventList.appendChild(row);
  });
}

async function loadEvents(personId) {
  const selectedOption = patientSelect.options[patientSelect.selectedIndex];
  selectedPatientLabel.textContent = isAdministrator
    ? selectedOption?.value
      ? `${selectedOption.textContent} (${selectedOption.dataset.roleCode === '101' ? 'Nurse' : 'Patient'})`
      : 'No schedule selected'
    : isNurse
      ? 'My nurse schedule'
      : 'My schedule';

  if (!personId) {
    const empty = document.createElement('div');
    empty.className = 'event-empty';
    empty.textContent = isAdministrator
      ? 'Select a patient or nurse to view scheduled events.'
      : 'No schedule events for this account.';
    eventList.replaceChildren(empty);
    return;
  }

  const loading = document.createElement('div');
  loading.className = 'event-empty';
  loading.textContent = 'Loading schedule...';
  eventList.replaceChildren(loading);

  try {
    const query = new URLSearchParams({ viewerId: currentUserId });
    const response = await fetch(
      `${API_BASE_URL}/${encodeURIComponent(personId)}?${query.toString()}`
    );
    const events = await response.json();
    if (!response.ok) {
      throw new Error(events.error || 'Unable to load schedule events.');
    }
    if (isAdministrator && patientSelect.value !== personId) {
      return;
    }
    renderEvents(events);
  } catch (error) {
    showMessage(error instanceof Error ? error.message : 'Unable to load schedule events.', true);
    eventList.replaceChildren();
  }
}

patientSelect.addEventListener('change', () => {
  scheduleMessage.textContent = '';
  loadEvents(getRecipientId());
});

eventForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const recipientId = getRecipientId();
  if (!recipientId) {
    showMessage('Select a patient or nurse first.', true);
    patientSelect.focus();
    return;
  }
  if (!currentUserId || !canAddSchedule) {
    showMessage('Only nurses can add to their own schedule; administrators can manage patient and nurse schedules.', true);
    return;
  }

  const eventName = document.getElementById('eventName').value.trim();
  const eventDescription = document.getElementById('eventDescription').value.trim();
  const eventTime = document.getElementById('eventTime').value;
  const daysRepeated = Array.from(
    document.querySelectorAll('input[name="days"]:checked')
  ).map((input) => input.value);

  if (!eventName || !eventTime) {
    showMessage('Enter an event name and time.', true);
    return;
  }

  const submitButton = eventForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  showMessage('Saving schedule event...');

  try {
    const response = await fetch(`${API_BASE_URL}/${encodeURIComponent(recipientId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        StaffID: currentUserId,
        EventName: eventName,
        EventDescription: eventDescription,
        EventTime: eventTime,
        DaysRepeated: daysRepeated
      })
    });
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || 'Unable to save the schedule event.');
    }

    eventForm.reset();
    await loadEvents(recipientId);
    showMessage('Event added to the schedule.');
  } catch (error) {
    showMessage(error instanceof Error ? error.message : 'Unable to save the schedule event.', true);
  } finally {
    submitButton.disabled = false;
  }
});

async function loadRecipients() {
  setRecipientPlaceholder('Loading patients and nurses...');
  patientSelect.disabled = true;

  try {
    const query = new URLSearchParams({ viewerId: currentUserId });
    const response = await fetch(`${API_BASE_URL}/recipients?${query.toString()}`);
    const recipients = await response.json();
    if (!response.ok) {
      throw new Error(recipients.error || 'Unable to load schedule recipients.');
    }

    setRecipientPlaceholder(recipients.length ? 'Choose a patient or nurse' : 'No patients or nurses found');
    [
      { roleCode: '100', label: 'Patients' },
      { roleCode: '101', label: 'Nurses' }
    ].forEach((group) => {
      const members = recipients.filter((person) => String(person.RoleCode) === group.roleCode);
      if (members.length === 0) {
        return;
      }

      const optionGroup = document.createElement('optgroup');
      optionGroup.label = group.label;
      members.forEach((person) => {
        const option = document.createElement('option');
        option.value = person.PersonID;
        option.textContent = person.Name;
        option.dataset.roleCode = String(person.RoleCode);
        optionGroup.appendChild(option);
      });
      patientSelect.appendChild(optionGroup);
    });
  } catch (error) {
    setRecipientPlaceholder('Could not load recipients');
    showMessage(error instanceof Error ? error.message : 'Unable to load schedule recipients.', true);
  } finally {
    patientSelect.disabled = false;
  }
}

if (!currentUserId) {
  showMessage('Sign in to view schedule events.', true);
} else if (isAdministrator) {
  loadRecipients();
} else if (isNurse || isPatient) {
  loadEvents(currentUserId);
} else {
  showMessage('This account is not allowed to view schedules.', true);
}
