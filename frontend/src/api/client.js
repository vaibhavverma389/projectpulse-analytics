import { io } from 'socket.io-client';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000').replace(/\/$/, '');

export async function apiFetch(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const err = new Error(data.error || `Request failed (${response.status})`);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}

export function createSocketConnection() {
  return io(API_BASE_URL, {
    withCredentials: true,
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
