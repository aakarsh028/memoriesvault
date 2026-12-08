const TOKEN_KEY = 'drivevault_auth_token_v1';

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function apiRequest(path, options = {}) {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Something went wrong.');
    err.status = res.status;
    throw err;
  }

  return data;
}

export const api = {
  getAuthConfig: () => apiRequest('/api/auth/config'),
  getMe: () => apiRequest('/api/auth/me'),
  register: (payload) =>
    apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload) =>
    apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  googleLogin: (payload) =>
    apiRequest('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getLinks: () => apiRequest('/api/links'),
  createLink: (payload) =>
    apiRequest('/api/links', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateLink: (id, payload) =>
    apiRequest(`/api/links/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteLink: (id) =>
    apiRequest(`/api/links/${id}`, {
      method: 'DELETE',
    }),
  syncGuestLinks: (links) =>
    apiRequest('/api/links/sync', {
      method: 'POST',
      body: JSON.stringify({ links }),
    }),
};
