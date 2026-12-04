import { useEffect, useRef, useState } from 'react';
import { createSocketConnection, getRealtimeMode } from '../api/client';

/**
 * Connects via Socket.IO when supported by the backend, or falls back to
 * visibility-aware REST polling when the backend runs in serverless mode.
 */
export function useRealtimeUpdates({
  projectSlug = 'all',
  pollIntervalMs = 15000,
  onPoll,
  onSocketReady,
}) {
  const [realtimeStatus, setRealtimeStatus] = useState('connecting');
  const onPollRef = useRef(onPoll);
  const onSocketReadyRef = useRef(onSocketReady);

  useEffect(() => {
    onPollRef.current = onPoll;
  }, [onPoll]);

  useEffect(() => {
    onSocketReadyRef.current = onSocketReady;
  }, [onSocketReady]);

  useEffect(() => {
    let cancelled = false;
    let socket = null;
    let pollTimer = null;

    const startPolling = (statusLabel) => {
      if (pollTimer) return;
      setRealtimeStatus(statusLabel);
      pollTimer = setInterval(() => {
        if (document.visibilityState === 'visible') {
          onPollRef.current?.();
        }
      }, pollIntervalMs);
    };

    const stopPolling = () => {
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
    };

    getRealtimeMode().then((mode) => {
      if (cancelled) return;

      if (mode === 'polling') {
        startPolling('polling');
        return;
      }

      socket = createSocketConnection();

      socket.on('connect', () => {
        stopPolling();
        setRealtimeStatus('live');
        socket.emit('subscribe:project', projectSlug);
      });

      socket.on('disconnect', () => {
        setRealtimeStatus('connecting');
      });

      socket.on('connect_error', () => {
        startPolling('polling');
      });

      onSocketReadyRef.current?.(socket);
    });

    return () => {
      cancelled = true;
      stopPolling();
      if (socket) {
        socket.disconnect();
      }
    };
  }, [projectSlug, pollIntervalMs]);

  return realtimeStatus;
}
