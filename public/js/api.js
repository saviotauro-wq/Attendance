async function apiRequest(path, options = {}) {
  const res = await fetch(path, {
    method: options.method || 'GET',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  let data = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const message = (data && data.error) || `Request failed (${res.status})`;
    throw new Error(message);
  }

  return data;
}

const api = {
  register: (payload) => apiRequest('/api/auth/register', { method: 'POST', body: payload }),
  login: (payload) => apiRequest('/api/auth/login', { method: 'POST', body: payload }),
  logout: () => apiRequest('/api/auth/logout', { method: 'POST' }),
  me: () => apiRequest('/api/auth/me'),

  clockIn: (payload) => apiRequest('/api/attendance/clock-in', { method: 'POST', body: payload }),
  clockOut: (payload) => apiRequest('/api/attendance/clock-out', { method: 'POST', body: payload }),
  status: () => apiRequest('/api/attendance/status'),
  myAttendance: (params) => apiRequest(`/api/attendance/me?${(params || new URLSearchParams())}`),

  adminUsers: () => apiRequest('/api/admin/users'),
  adminAttendance: (params) =>
    apiRequest(`/api/admin/attendance?${(params || new URLSearchParams())}`),
};
