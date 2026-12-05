import { io } from 'socket.io-client';

const DEFAULT_BACKEND_URL = import.meta.env.DEV
  ? 'http://localhost:5000'
  : 'https://backend-flax-sigma-33.vercel.app';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || DEFAULT_BACKEND_URL).replace(/\/$/, '');

const FALLBACK_TOKEN_KEY = 'pp_session_token';
let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export function getFallbackToken() {
  try {
    return sessionStorage.getItem(FALLBACK_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setFallbackToken(token) {
  try {
    if (token) {
      sessionStorage.setItem(FALLBACK_TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(FALLBACK_TOKEN_KEY);
    }
  } catch {
    // Ignore storage access errors
  }
}

export async function apiFetch(path, options = {}) {
  const fallbackToken = options.skipAuthHeader ? '' : getFallbackToken();
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(fallbackToken ? { Authorization: `Bearer ${fallbackToken}` } : {}),
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && !options.skipUnauthorizedHandler) {
      unauthorizedHandler?.();
    }
    const err = new Error(data.error || `Request failed (${response.status})`);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}

export async function apiDownload(path, fallbackFilename = 'export.csv') {
  const fallbackToken = getFallbackToken();
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'GET',
    credentials: 'include',
    headers: {
      ...(fallbackToken ? { Authorization: `Bearer ${fallbackToken}` } : {}),
    },
  });

  if (!response.ok) {
    if (response.status === 401) {
      unauthorizedHandler?.();
    }
    const errBody = await response.json().catch(() => ({}));
    throw new Error(errBody.error || `Export failed (${response.status})`);
  }

  const blob = await response.blob();
  const disposition = response.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || fallbackFilename;

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function createSocketConnection() {
  const fallbackToken = getFallbackToken();
  return io(API_BASE_URL, {
    withCredentials: true,
    ...(fallbackToken ? { auth: { token: fallbackToken } } : {}),
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1500,
  });
}

let realtimeModePromise = null;

export async function getRealtimeMode() {
  const configured = (import.meta.env.VITE_REALTIME_MODE || '').trim().toLowerCase();
  if (configured === 'polling' || configured === 'websocket') {
    return configured;
  }

  if (!realtimeModePromise) {
    realtimeModePromise = apiFetch('/api/health')
      .then((data) => (data?.realtime === 'polling' ? 'polling' : 'websocket'))
      .catch(() => 'websocket');
  }

  return realtimeModePromise;
}
