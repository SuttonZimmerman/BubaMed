const API_BASE_URL = '/api/timeclock';
const BREAK_API_BASE_URL = '/api/breaks';
const employeeId = localStorage.getItem('bubamedPersonId');
const roleCode = Number(localStorage.getItem('bubamedRoleCode'));
const isStaff = Boolean(employeeId) && Number.isFinite(roleCode) && roleCode >= 101;

const clockInButton = document.getElementById('clockInButton');
const clockOutButton = document.getElementById('clockOutButton');
const startBreakButton = document.getElementById('startBreakButton');
const endBreakButton = document.getElementById('endBreakButton');
const statusText = document.getElementById('statusText');
const clockInTime = document.getElementById('clockInTime');
const clockOutTime = document.getElementById('clockOutTime');
const breakStartTime = document.getElementById('breakStartTime');
const breakEndTime = document.getElementById('breakEndTime');
const currentTime = document.getElementById('currentTime');
const message = document.getElementById('message');
const actionButtons = [clockInButton, clockOutButton, startBreakButton, endBreakButton];
const timeclockAppShell = document.querySelector('.app-shell');
const accessDenied = document.getElementById('timeclockAccessDenied');
const payPeriodLabel = document.getElementById('payPeriodLabel');
const periodWorkHours = document.getElementById('periodWorkHours');
const periodBreakHours = document.getElementById('periodBreakHours');
const shiftHistory = document.getElementById('shiftHistory');

function formatDateTime(date) {
  return date ? new Date(date).toLocaleString() : '—';
}

function showMessage(text, error = false) {
  message.textContent = text;
  message.style.color = error ? '#a33b35' : '#23766d';
}

function updateCurrentTime() {
  currentTime.textContent = new Date().toLocaleTimeString();
}

function disableActions() {
  actionButtons.forEach((button) => {
    button.disabled = true;
  });
}

function formatHours(hours) {
  return `${Number(hours).toFixed(2)} hours`;
}

function renderShiftHistory(shifts) {
  shiftHistory.replaceChildren();

  if (shifts.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'event-empty';
    empty.textContent = 'No shifts recorded for this pay period.';
    shiftHistory.appendChild(empty);
    return;
  }

  shifts.forEach((shift) => {
    const row = document.createElement('article');
    row.className = 'period-shift-row';

    const header = document.createElement('div');
    header.className = 'period-shift-header';

    const workDay = document.createElement('strong');
    workDay.textContent = shift.workDay;

    const workHours = document.createElement('span');
    workHours.textContent = `${formatHours(shift.workHours)} worked`;
    header.append(workDay, workHours);

    const times = document.createElement('div');
    times.className = 'period-shift-times';
    times.textContent = `Clocked in ${shift.clockIn} · Clocked out ${shift.clockOut}`;
    row.append(header, times);

    const breaks = document.createElement('div');
    breaks.className = 'period-shift-breaks';
    const breakHeading = document.createElement('strong');
    breakHeading.textContent = `Breaks (${formatHours(shift.breakHours)} total)`;
    breaks.appendChild(breakHeading);

    if (shift.breaks.length === 0) {
      const noBreaks = document.createElement('span');
      noBreaks.className = 'period-break-row';
      noBreaks.textContent = 'No recorded breaks.';
      breaks.appendChild(noBreaks);
    } else {
      shift.breaks.forEach((breakRecord) => {
        const breakRow = document.createElement('div');
        breakRow.className = 'period-break-row';

        const breakTimes = document.createElement('span');
        breakTimes.textContent = `${breakRecord.start} – ${breakRecord.end}`;

        const breakHours = document.createElement('strong');
        breakHours.textContent = formatHours(breakRecord.hours);

        breakRow.append(breakTimes, breakHours);
        breaks.appendChild(breakRow);
      });
    }

    row.appendChild(breaks);
    shiftHistory.appendChild(row);
  });
}

function updateStatus(data) {
  const onBreak = Boolean(data.onBreak);
  statusText.textContent = onBreak
    ? 'On Break'
    : data.clockedIn
      ? 'Clocked In'
      : data.clockOutTime
        ? 'Clocked Out'
        : 'Not clocked in';
  clockInTime.textContent = formatDateTime(data.clockInTime);
  clockOutTime.textContent = formatDateTime(data.clockOutTime);
  breakStartTime.textContent = formatDateTime(data.breakStartTime);
  breakEndTime.textContent = formatDateTime(data.breakEndTime);

  clockInButton.disabled = data.clockedIn;
  clockOutButton.disabled = !data.clockedIn || onBreak;
  startBreakButton.disabled = !data.clockedIn || onBreak;
  endBreakButton.disabled = !onBreak;
}

async function loadStatus() {
  if (!isStaff) {
    disableActions();
    showMessage('Sign in with a staff account to use the time clock.', true);
    return false;
  }

  try {
    const response = await fetch(`${API_BASE_URL}/${encodeURIComponent(employeeId)}`);
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Unable to load time clock status.');
    }
    updateStatus(data);
    return true;
  } catch (error) {
    disableActions();
    showMessage(error instanceof Error ? error.message : 'Unable to load time clock status.', true);
    return false;
  }
}

async function loadSummary() {
  try {
    const query = new URLSearchParams({ employeeId });
    const response = await fetch(`${API_BASE_URL}/summary?${query.toString()}`);
    const summary = await response.json();
    if (!response.ok) {
      throw new Error(summary.error || 'Unable to load biweekly hours.');
    }

    payPeriodLabel.textContent = summary.periodLabel;
    periodWorkHours.textContent = formatHours(summary.totalWorkHours);
    periodBreakHours.textContent = formatHours(summary.totalBreakHours);
    renderShiftHistory(summary.shifts);
  } catch (error) {
    payPeriodLabel.textContent = 'Unable to load pay period';
    periodWorkHours.textContent = '—';
    periodBreakHours.textContent = '—';
    shiftHistory.replaceChildren();
    const errorMessage = document.createElement('div');
    errorMessage.className = 'event-empty';
    errorMessage.textContent = error instanceof Error
      ? error.message
      : 'Unable to load biweekly hours.';
    shiftHistory.appendChild(errorMessage);
  }
}

async function sendAction(url, successMessage) {
  if (!isStaff) {
    showMessage('Sign in with a staff account to use the time clock.', true);
    return;
  }

  disableActions();
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ employeeId })
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Unable to update time clock.');
    }

    const statusLoaded = await loadStatus();
    await loadSummary();
    if (statusLoaded) {
      showMessage(successMessage);
    }
  } catch (error) {
    await loadStatus();
    showMessage(error instanceof Error ? error.message : 'Unable to update time clock.', true);
  }
}

function clockIn() {
  return sendAction(`${API_BASE_URL}/clock-in`, 'Successfully clocked in.');
}

function clockOut() {
  return sendAction(`${API_BASE_URL}/clock-out`, 'Successfully clocked out.');
}

function startBreak() {
  return sendAction(`${BREAK_API_BASE_URL}/start`, 'Break started successfully.');
}

function endBreak() {
  return sendAction(`${BREAK_API_BASE_URL}/end`, 'Break ended successfully.');
}

clockInButton.addEventListener('click', clockIn);
clockOutButton.addEventListener('click', clockOut);
startBreakButton.addEventListener('click', startBreak);
endBreakButton.addEventListener('click', endBreak);

if (isStaff) {
  setInterval(updateCurrentTime, 1000);
  setInterval(loadSummary, 60000);
  updateCurrentTime();
  disableActions();
  loadStatus();
  loadSummary();
} else {
  timeclockAppShell.style.display = 'none';
  accessDenied.hidden = false;
  disableActions();
}
