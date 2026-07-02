const userFilter = document.getElementById('userFilter');
const fromFilter = document.getElementById('fromFilter');
const toFilter = document.getElementById('toFilter');
const clearFiltersBtn = document.getElementById('clearFiltersBtn');
const exportLink = document.getElementById('exportLink');
const filterError = document.getElementById('filterError');
const attendanceBody = document.getElementById('attendanceBody');

const editModal = document.getElementById('editModal');
const editClockInTime = document.getElementById('editClockInTime');
const editClockInAddress = document.getElementById('editClockInAddress');
const editClockOutTime = document.getElementById('editClockOutTime');
const editClockOutAddress = document.getElementById('editClockOutAddress');
const editError = document.getElementById('editError');
let editingRecordId = null;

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

function isoToDatetimeLocal(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function currentFilters() {
  const params = new URLSearchParams();
  if (userFilter.value) params.set('userId', userFilter.value);
  if (fromFilter.value) params.set('from', `${fromFilter.value}T00:00:00.000`);
  if (toFilter.value) params.set('to', `${toFilter.value}T23:59:59.999`);
  return params;
}

async function ensureAdmin() {
  try {
    const user = await api.me();
    if (user.role !== 'admin') {
      window.location.href = '/dashboard.html';
    }
  } catch {
    window.location.href = '/index.html';
  }
}

async function loadUsers() {
  const users = await api.adminUsers();
  for (const user of users) {
    const opt = document.createElement('option');
    opt.value = user.id;
    opt.textContent = `${user.name} (${user.email})`;
    userFilter.appendChild(opt);
  }
}

async function loadAttendance() {
  filterError.textContent = '';
  exportLink.href = `/api/admin/attendance/export?${currentFilters().toString()}`;

  let records;
  try {
    records = await api.adminAttendance(currentFilters());
  } catch (err) {
    filterError.textContent = err.message;
    return;
  }

  attendanceBody.innerHTML = '';
  for (const record of records) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${record.user_name}</td>
      <td>${formatTime(record.clock_in_time)}</td>
      <td>${locationLabel(record, 'clock_in')}</td>
      <td>${formatTime(record.clock_out_time)}</td>
      <td>${locationLabel(record, 'clock_out')}</td>
      <td>
        <div class="row-actions">
          <button class="secondary" data-action="edit" data-id="${record.id}">Edit</button>
          <button class="danger" data-action="delete" data-id="${record.id}">Delete</button>
        </div>
      </td>
    `;
    attendanceBody.appendChild(tr);
  }
}

function openEditModal(record) {
  editingRecordId = record.id;
  editError.textContent = '';
  editClockInTime.value = isoToDatetimeLocal(record.clock_in_time);
  editClockInAddress.value = record.clock_in_address || '';
  editClockOutTime.value = isoToDatetimeLocal(record.clock_out_time);
  editClockOutAddress.value = record.clock_out_address || '';
  editModal.style.display = 'flex';
}

function closeEditModal() {
  editModal.style.display = 'none';
  editingRecordId = null;
}

async function findRecordById(id) {
  const records = await api.adminAttendance(currentFilters());
  return records.find((r) => r.id === id);
}

attendanceBody.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const id = Number(button.dataset.id);

  if (button.dataset.action === 'delete') {
    if (!confirm('Delete this attendance record? This cannot be undone.')) return;
    await apiRequest(`/api/admin/attendance/${id}`, { method: 'DELETE' });
    await loadAttendance();
    return;
  }

  if (button.dataset.action === 'edit') {
    const record = await findRecordById(id);
    if (record) openEditModal(record);
  }
});

document.getElementById('cancelEditBtn').addEventListener('click', closeEditModal);

document.getElementById('saveEditBtn').addEventListener('click', async () => {
  editError.textContent = '';
  const payload = {
    clock_in_time: editClockInTime.value || null,
    clock_in_address: editClockInAddress.value || null,
    clock_out_time: editClockOutTime.value || null,
    clock_out_address: editClockOutAddress.value || null,
  };

  try {
    await apiRequest(`/api/admin/attendance/${editingRecordId}`, {
      method: 'PATCH',
      body: payload,
    });
    closeEditModal();
    await loadAttendance();
  } catch (err) {
    editError.textContent = err.message;
  }
});

userFilter.addEventListener('change', loadAttendance);
fromFilter.addEventListener('change', loadAttendance);
toFilter.addEventListener('change', loadAttendance);

clearFiltersBtn.addEventListener('click', () => {
  userFilter.value = '';
  fromFilter.value = '';
  toFilter.value = '';
  loadAttendance();
});

document.getElementById('logoutBtn').addEventListener('click', async () => {
  await api.logout();
  window.location.href = '/index.html';
});

(async function init() {
  await ensureAdmin();
  await loadUsers();
  await loadAttendance();
})();
