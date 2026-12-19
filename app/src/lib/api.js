const SERVER_URL_KEY = 'legend_turf_server_url';
const AUTH_TOKEN_KEY = 'legend_turf_auth_token';
export const DEFAULT_SERVER_URL = 'https://cric-ibj5.onrender.com';

/**
 * Resolve backend base URL:
 * 1) User override saved in localStorage (optional override for LAN Wi-Fi / custom server)
 * 2) Vite build-time env var VITE_API_URL
 * 3) Default deployed Render backend URL (https://cric-ibj5.onrender.com)
 */
export function getServerUrl() {
  const saved = localStorage.getItem(SERVER_URL_KEY);
  if (saved && saved.trim()) return saved.trim().replace(/\/+$/, '');
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl && envUrl.trim()) return envUrl.trim().replace(/\/+$/, '');
  return DEFAULT_SERVER_URL;
}

export function setServerUrl(url) {
  const cleaned = String(url || '').trim().replace(/\/+$/, '');
  if (!cleaned) localStorage.removeItem(SERVER_URL_KEY);
  else localStorage.setItem(SERVER_URL_KEY, cleaned);
}

/**
 * Base URL for shareable public viewer links.
 * Uses current web origin when hosted online, otherwise defaults to the Render server URL.
 */
export function getPublicBaseUrl() {
  if (typeof window !== 'undefined' && /^https?:\/\//.test(window.location.origin) && !window.location.origin.includes('localhost')) {
    return window.location.origin;
  }
  return getServerUrl();
}

export function getAuthToken() {
  return localStorage.getItem(AUTH_TOKEN_KEY) || '';
}

export function setAuthToken(token) {
  if (!token) localStorage.removeItem(AUTH_TOKEN_KEY);
  else localStorage.setItem(AUTH_TOKEN_KEY, String(token));
}

export function clearAuthToken() {
  localStorage.removeItem(AUTH_TOKEN_KEY);
}

export async function apiFetch(path, options = {}) {
  const base = getServerUrl();
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${base}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  health: () => apiFetch('/api/health'),
  verifyPin: (pin) =>
    apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    }),
  checkSession: () => apiFetch('/api/auth/session'),
  logout: () =>
    apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => ({ ok: true })),

  // Public Read-Only Viewer Endpoints
  getViewerMatches: () => apiFetch('/api/viewer/matches'),
  getViewerMatch: (id) => apiFetch(`/api/viewer/matches/${id}`),

  // Teams & Players
  getTeams: () => apiFetch('/api/teams'),
  createTeam: (payload) =>
    apiFetch('/api/teams', { method: 'POST', body: JSON.stringify(payload) }),
  updateTeam: (id, payload) =>
    apiFetch(`/api/teams/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteTeam: (id) =>
    apiFetch(`/api/teams/${id}`, { method: 'DELETE' }),
  addPlayers: (teamId, payload) =>
    apiFetch(`/api/teams/${teamId}/players`, { method: 'POST', body: JSON.stringify(payload) }),
  updatePlayer: (id, payload) =>
    apiFetch(`/api/players/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deletePlayer: (id) =>
    apiFetch(`/api/players/${id}`, { method: 'DELETE' }),
  getPlayerStats: (id) => apiFetch(`/api/players/${id}/stats`),

  // Matches & Scoring
  getMatches: () => apiFetch('/api/matches'),
  getMatch: (id) => apiFetch(`/api/matches/${id}`),
  createMatch: (payload) =>
    apiFetch('/api/matches', { method: 'POST', body: JSON.stringify(payload) }),
  deleteMatch: (id) =>
    apiFetch(`/api/matches/${id}`, { method: 'DELETE' }),
  startMatch: (id, payload) =>
    apiFetch(`/api/matches/${id}/start`, { method: 'POST', body: JSON.stringify(payload) }),
  startInnings2: (id, payload) =>
    apiFetch(`/api/matches/${id}/start-innings2`, { method: 'POST', body: JSON.stringify(payload) }),
  recordBall: (id, payload) =>
    apiFetch(`/api/matches/${id}/ball`, { method: 'POST', body: JSON.stringify(payload) }),
  undoBall: (id) =>
    apiFetch(`/api/matches/${id}/undo`, { method: 'POST' }),
  swapStrike: (id) =>
    apiFetch(`/api/matches/${id}/swap-strike`, { method: 'POST' }),
  setBatter: (id, payload) =>
    apiFetch(`/api/matches/${id}/set-batter`, { method: 'POST', body: JSON.stringify(payload) }),
  setBowler: (id, bowler_id) =>
    apiFetch(`/api/matches/${id}/set-bowler`, { method: 'POST', body: JSON.stringify({ bowler_id }) }),
  endInnings: (id) =>
    apiFetch(`/api/matches/${id}/end-innings`, { method: 'POST' }),
  endMatch: (id, payload) =>
    apiFetch(`/api/matches/${id}/end-match`, { method: 'POST', body: JSON.stringify(payload) }),
  setManOfMatch: (id, payload) =>
    apiFetch(`/api/matches/${id}/man-of-match`, { method: 'POST', body: JSON.stringify(payload) }),

  // Analytics
  getAnalytics: () => apiFetch('/api/analytics'),

  // Admin
  clearAll: () => apiFetch('/api/admin/clear-all', { method: 'POST' }),
  seedSample: () => apiFetch('/api/admin/seed-sample', { method: 'POST' }),
};
