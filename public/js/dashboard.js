const statusBadge = document.getElementById('statusBadge');
const statusDetail = document.getElementById('statusDetail');
const clockInBtn = document.getElementById('clockInBtn');
const clockOutBtn = document.getElementById('clockOutBtn');
const actionError = document.getElementById('actionError');
const historyBody = document.getElementById('historyBody');
const fromFilter = document.getElementById('fromFilter');
const toFilter = document.getElementById('toFilter');
const clearFiltersBtn = document.getElementById('clearFiltersBtn');
const exportLink = document.getElementById('exportLink');

function currentFilters() {
  const params = new URLSearchParams();
  if (fromFilter.value) params.set('from', `${fromFilter.value}T00:00:00.000`);
  if (toFilter.value) params.set('to', `${toFilter.value}T23:59:59.999`);
  return params;
}

function formatTime(iso) {
  if (!iso) return '-';
  return new Date(iso).toLocaleString();
}

function locationLabel(record, prefix) {
  const address = record[`${prefix}_address`];
  const lat = record[`${prefix}_lat`];
  const lon = record[`${prefix}_lon`];
  if (address) return address;
  if (lat != null && lon != null) return `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
  return '-';
}

async function loadMe() {
  try {
    const user = await api.me();
    document.getElementById('greeting').textContent = `Hi, ${user.name}`;
  } catch {
    window.location.href = '/index.html';
  }
}

async function refreshStatus() {
  const { clockedIn, record } = await api.status();
  if (clockedIn) {
    statusBadge.textContent = 'Clocked in';
    statusBadge.className = 'badge in';
    statusDetail.textContent = `Since ${formatTime(record.clock_in_time)} at ${locationLabel(record, 'clock_in')}`;
    clockInBtn.style.display = 'none';
    clockOutBtn.style.display = '';
  } else {
    statusBadge.textContent = 'Clocked out';
    statusBadge.className = 'badge out';
    statusDetail.textContent = '';
    clockInBtn.style.display = '';
    clockOutBtn.style.display = 'none';
  }
}

async function refreshHistory() {
  exportLink.href = `/api/attendance/me/export?${currentFilters().toString()}`;
  const records = await api.myAttendance(currentFilters());
  historyBody.innerHTML = '';
  for (const record of records) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${formatTime(record.clock_in_time)}</td>
      <td>${locationLabel(record, 'clock_in')}</td>
      <td>${formatTime(record.clock_out_time)}</td>
      <td>${locationLabel(record, 'clock_out')}</td>
    `;
    historyBody.appendChild(tr);
  }
}

async function withLocationAction(button, action) {
  actionError.textContent = '';
  button.disabled = true;
  const originalText = button.textContent;
  button.textContent = 'Getting location…';
  try {
    const location = await captureLocation();
    await action(location);
    await Promise.all([refreshStatus(), refreshHistory()]);
  } catch (err) {
    actionError.textContent = err.message;
  } finally {
    button.disabled = false;
    button.textContent = originalText;
  }
}

clockInBtn.addEventListener('click', () =>
  withLocationAction(clockInBtn, (loc) => api.clockIn(loc))
);

clockOutBtn.addEventListener('click', () =>
  withLocationAction(clockOutBtn, (loc) => api.clockOut(loc))
);

document.getElementById('logoutBtn').addEventListener('click', async () => {
  await api.logout();
  window.location.href = '/index.html';
});

fromFilter.addEventListener('change', refreshHistory);
toFilter.addEventListener('change', refreshHistory);
clearFiltersBtn.addEventListener('click', () => {
  fromFilter.value = '';
  toFilter.value = '';
  refreshHistory();
});

loadMe();
refreshStatus();
refreshHistory();
