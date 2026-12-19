const SERVER_URL_KEY = 'legend_turf_server_url';
const SCORER_PIN_KEY = 'legend_turf_scorer_pin';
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

export function getSavedPin() {
  return localStorage.getItem(SCORER_PIN_KEY) || '';
}

export function setSavedPin(pin) {
  if (!pin) localStorage.removeItem(SCORER_PIN_KEY);
  else localStorage.setItem(SCORER_PIN_KEY, String(pin));
}

export async function apiFetch(path, options = {}) {
  const base = getServerUrl();
  const pin = getSavedPin();
  const headers = {
    'Content-Type': 'application/json',
    ...(pin ? { 'x-scorer-pin': pin } : {}),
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
    apiFetch('/api/auth/verify-pin', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    }),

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
