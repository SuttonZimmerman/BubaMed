(() => {
const currentUserId = localStorage.getItem('bubamedPersonId');
const email = sessionStorage.getItem('bubamedEmail') || '';
const personName = sessionStorage.getItem('bubamedName') ||
  email.split('@')[0].replace(/[._-]/g, ' ').trim();
const roleCode = Number(localStorage.getItem('bubamedRoleCode'));
const roleNames = {
  100: 'Patient',
  101: 'Nurse',
  199: 'Administrator'
};
const role = roleNames[roleCode] || localStorage.getItem('bubamedRole') || 'User';
const hasStaffAccess = Number.isFinite(roleCode) && roleCode >= 101;
const hasAdminAccess = Number.isFinite(roleCode) && roleCode >= 199;
const isPatient = roleCode === 100;

if (!hasStaffAccess) {
  document.querySelectorAll('[data-staff-only]').forEach((element) => {
    element.style.display = 'none';
  });
}
if (!hasAdminAccess) {
  document.querySelectorAll('[data-admin-only]').forEach((element) => {
    element.style.display = 'none';
  });
} else {
  document.querySelectorAll('.task-nav').forEach((navigation) => {
    navigation.classList.add('has-admin-tasks');
  });
}

document.querySelectorAll('[data-user-email]').forEach((element) => {
  element.textContent = email;
});

document.querySelectorAll('[data-user-role]').forEach((element) => {
  element.textContent = role;
});

const avatar = document.querySelector('[data-user-avatar]');
if (avatar) {
  avatar.textContent = personName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || 'BM';
}

const greetingName = document.querySelector('[data-greeting-name]');
if (greetingName) {
  greetingName.textContent = personName
    ? personName.replace(/\b\w/g, (letter) => letter.toUpperCase())
    : 'there';
}

const now = new Date();
const todayDate = document.getElementById('todayDate');
if (todayDate) {
  todayDate.textContent = now.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  });
}

const greetingPrefix = document.getElementById('greetingPrefix');
if (greetingPrefix) {
  greetingPrefix.textContent = now.getHours() < 12
    ? 'Good morning'
    : now.getHours() < 18
      ? 'Good afternoon'
      : 'Good evening';
}

document.querySelectorAll('.task-link').forEach((link) => {
  link.addEventListener('click', () => {
    document.querySelectorAll('.task-link').forEach((item) => item.classList.remove('active'));
    link.classList.add('active');
  });
});

document.querySelector('[data-logout]')?.addEventListener('click', () => {
  sessionStorage.removeItem('bubamedEmail');
  sessionStorage.removeItem('bubamedName');
  localStorage.removeItem('bubamedPersonId');
  localStorage.removeItem('bubamedRole');
  localStorage.removeItem('bubamedRoleCode');
  window.location.href = 'login.html';
});

const scheduleList = document.getElementById('dashboardScheduleList');
const listTitle = document.getElementById('dashboardListTitle');
const viewAllLink = document.getElementById('dashboardViewAll');
const overviewTitle = document.getElementById('overviewTitle');
const overviewDate = document.getElementById('overviewDate');
const hasDashboard = Boolean(
  scheduleList && listTitle && viewAllLink && overviewTitle && overviewDate
);

function setMetric(index, label, value, note = '') {
  document.getElementById(`metricLabel${index}`).textContent = label;
  document.getElementById(`metricValue${index}`).textContent = value;
  document.getElementById(`metricNote${index}`).textContent = note;
}

function setScheduleMessage(text) {
  scheduleList.replaceChildren();
  const empty = document.createElement('div');
  empty.className = 'event-empty';
  empty.textContent = text;
  scheduleList.appendChild(empty);
}

function formatTime(time) {
  if (!time || !/^\d{2}:\d{2}$/.test(time)) {
    return time || '—';
  }
  const [hourString, minute] = time.split(':');
  const hour = Number(hourString);
  return `${hour % 12 || 12}:${minute} ${hour >= 12 ? 'PM' : 'AM'}`;
}

function createScheduleRow({ time, title, description, status, color }) {
  const row = document.createElement('article');
  row.className = 'schedule-item';

  const timeLabel = document.createElement('span');
  timeLabel.className = 'schedule-time';
  timeLabel.textContent = time;

  const line = document.createElement('span');
  line.className = `schedule-line${color ? ` ${color}` : ''}`;

  const details = document.createElement('div');
  details.className = 'schedule-details';

  const titleLabel = document.createElement('strong');
  titleLabel.textContent = title;

  const descriptionLabel = document.createElement('span');
  descriptionLabel.textContent = description;
  details.append(titleLabel, descriptionLabel);

  const statusLabel = document.createElement('span');
  statusLabel.className = 'status-chip';
  statusLabel.textContent = status;
  row.append(timeLabel, line, details, statusLabel);
  return row;
}

function eventOccursOn(event, date) {
  const repeats = String(event.DaysRepeated || '')
    .split(',')
    .map((day) => day.trim().toLowerCase());
  const dayCode = new Intl.DateTimeFormat('en-US', { weekday: 'short' })
    .format(date)
    .toLowerCase();
  return repeats.includes('every day') ||
    repeats.some((day) => day.startsWith(dayCode));
}

function findNextPatientEvent(events, now) {
  const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  for (let daysFromNow = 0; daysFromNow <= 7; daysFromNow += 1) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysFromNow);
    const nextEvent = events
      .filter((event) => eventOccursOn(event, date))
      .filter((event) => daysFromNow > 0 || event.EventTime >= currentTime)
      .sort((left, right) => left.EventTime.localeCompare(right.EventTime))[0];

    if (nextEvent) {
      return { event: nextEvent, daysFromNow };
    }
  }

  return null;
}

function renderPatientSchedule(events) {
  const now = new Date();
  const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const scheduledEvents = [...events]
    .sort((left, right) => left.EventTime.localeCompare(right.EventTime));

  scheduleList.replaceChildren();
  if (scheduledEvents.length === 0) {
    setScheduleMessage('No events are scheduled.');
  } else {
    scheduledEvents.forEach((event, index) => {
      const occursToday = eventOccursOn(event, now);
      const isUpcoming = occursToday && event.EventTime >= currentTime;
      const eventDescription = event.EventDescription || 'Scheduled event';
      scheduleList.appendChild(createScheduleRow({
        time: formatTime(event.EventTime),
        title: event.EventName,
        description: `${eventDescription} · ${event.DaysRepeated || 'Every day'}`,
        status: isUpcoming ? 'Upcoming' : occursToday ? 'Today' : 'Scheduled',
        color: ['blue', 'gold'][index % 2]
      }));
    });
  }

  const nextEvent = findNextPatientEvent(scheduledEvents, now);
  const nextEventDay = nextEvent
    ? nextEvent.daysFromNow === 0
      ? 'today'
      : new Intl.DateTimeFormat('en-US', { weekday: 'short' })
        .format(new Date(now.getFullYear(), now.getMonth(), now.getDate() + nextEvent.daysFromNow))
    : 'none scheduled';
  setMetric(1, 'Scheduled events', String(scheduledEvents.length), 'total');
  setMetric(4, 'Next event', nextEvent ? formatTime(nextEvent.event.EventTime) : '—', nextEventDay);
}

function renderStaffShifts(shifts) {
  scheduleList.replaceChildren();
  const recentShifts = shifts.slice(0, 4);
  if (recentShifts.length === 0) {
    setScheduleMessage('No shifts recorded in this pay period.');
    return;
  }

  recentShifts.forEach((shift, index) => {
    scheduleList.appendChild(createScheduleRow({
      time: shift.clockIn,
      title: shift.workDay,
      description: `${shift.clockIn} – ${shift.clockOut} · ${Number(shift.workHours).toFixed(2)} hours worked · ${Number(shift.breakHours).toFixed(2)} hours on break`,
      status: shift.clockOut === 'In progress' ? 'In progress' : 'Recorded',
      color: ['blue', 'gold'][index % 2]
    }));
  });
}

async function fetchJSON(url) {
  const response = await fetch(url);
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || 'Unable to load dashboard data.');
  }
  return result;
}

async function loadPatientDashboard() {
  const query = new URLSearchParams({ viewerId: currentUserId });
  const personPath = encodeURIComponent(currentUserId);
  const [scheduleResult, medicationResult, checkupResult] = await Promise.allSettled([
    fetchJSON(`/api/schedules/${personPath}?${query.toString()}`),
    fetchJSON(`/api/medications/${personPath}?${query.toString()}`),
    fetchJSON(`/api/checkups/${personPath}?${query.toString()}`)
  ]);

  if (scheduleResult.status === 'fulfilled') {
    const events = scheduleResult.value;
    renderPatientSchedule(events);
  } else {
    setScheduleMessage(scheduleResult.reason instanceof Error
      ? scheduleResult.reason.message
      : 'Unable to load your schedule.');
    setMetric(1, 'Scheduled events', '—', 'unavailable');
    setMetric(4, 'Next event', '—', 'unavailable');
  }

  if (medicationResult.status === 'fulfilled') {
    setMetric(2, 'Medication records', String(medicationResult.value.length), 'records');
  } else {
    setMetric(2, 'Medication records', '—', 'unavailable');
  }

  if (checkupResult.status === 'fulfilled') {
    setMetric(3, 'Checkup records', String(checkupResult.value.length), 'records');
  } else {
    setMetric(3, 'Checkup records', '—', 'unavailable');
  }
}

function getShiftStatus(status) {
  if (status.onBreak) {
    return 'On break';
  }
  if (status.clockedIn) {
    return 'Clocked in';
  }
  return status.clockOutTime ? 'Clocked out' : 'Not clocked in';
}

async function loadStaffDashboard() {
  listTitle.textContent = 'Recent shifts';
  viewAllLink.href = 'timeclock.html';
  viewAllLink.textContent = 'View timeclock';
  overviewTitle.textContent = 'Work overview';

  const summaryQuery = new URLSearchParams({ employeeId: currentUserId });
  const [statusResult, summaryResult] = await Promise.allSettled([
    fetchJSON(`/api/timeclock/${encodeURIComponent(currentUserId)}`),
    fetchJSON(`/api/timeclock/summary?${summaryQuery.toString()}`)
  ]);

  if (statusResult.status === 'fulfilled') {
    setMetric(3, 'Current shift', getShiftStatus(statusResult.value), '');
  } else {
    setMetric(3, 'Current shift', '—', 'unavailable');
  }

  if (summaryResult.status === 'fulfilled') {
    const summary = summaryResult.value;
    setMetric(1, 'Hours this period', Number(summary.totalWorkHours).toFixed(2), 'hours');
    setMetric(2, 'Break hours', Number(summary.totalBreakHours).toFixed(2), 'hours');
    setMetric(4, 'Shifts this period', String(summary.shifts.length), 'shifts');
    overviewDate.textContent = summary.periodLabel;
    renderStaffShifts(summary.shifts);
  } else {
    setMetric(1, 'Hours this period', '—', 'unavailable');
    setMetric(2, 'Break hours', '—', 'unavailable');
    setMetric(4, 'Shifts this period', '—', 'unavailable');
    overviewDate.textContent = 'Unable to load period';
    setScheduleMessage(summaryResult.reason instanceof Error
      ? summaryResult.reason.message
      : 'Unable to load your shifts.');
  }
}

if (hasDashboard && !currentUserId) {
  window.location.replace('login.html');
} else if (hasDashboard && isPatient) {
  listTitle.textContent = 'My schedule';
  viewAllLink.href = 'schedule.html';
  overviewTitle.textContent = 'Care overview';
  overviewDate.textContent = now.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
  loadPatientDashboard();
} else if (hasDashboard && hasStaffAccess) {
  loadStaffDashboard();
} else if (hasDashboard) {
  setScheduleMessage('This account does not have a patient or staff dashboard.');
}
})();
