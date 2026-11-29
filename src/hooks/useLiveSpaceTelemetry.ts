import { useEffect, useState } from 'react';

export interface LiveSpaceTelemetryPayload {
  serverTimeMs: number;
  serverTimeIso: string;
  sourceHealth: {
    swpc: boolean;
    iss: boolean;
    dsn: boolean;
  };
  spaceWeather: {
    kpIndex: number | null;
    geomagneticScale: string;
    xrayClass: string | null;
    xrayFlux: number | null;
    solarWindSpeedKmS: number | null;
    solarWindDensityPcm3: number | null;
    solarWindTempK: number | null;
    imfBtNt: number | null;
    imfBzNt: number | null;
    updatedAt: string | null;
  };
  iss: {
    latitude: number | null;
    longitude: number | null;
    altitudeKm: number | null;
    velocityKmH: number | null;
    visibility: string | null;
    timestampMs: number | null;
  };
  dsn: {
    activeCarriers: number | null;
    jwstStation: string | null;
    activeCraft: string[];
  };
}

export type TelemetryConnectionStatus = 'live' | 'connecting' | 'reconnecting';

interface TelemetryStoreState {
  data: LiveSpaceTelemetryPayload | null;
  status: TelemetryConnectionStatus;
  lastUpdatedMs: number | null;
  clockOffsetMs: number;
}

type TelemetryListener = (state: TelemetryStoreState) => void;

const listeners = new Set<TelemetryListener>();
let storeState: TelemetryStoreState = {
  data: null,
  status: 'connecting',
  lastUpdatedMs: null,
  clockOffsetMs: 0,
};

let eventSource: EventSource | null = null;
let fallbackInterval: ReturnType<typeof setInterval> | null = null;
let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;

function notify() {
  for (const listener of listeners) {
    listener(storeState);
  }
}

function updateFromPayload(payload: LiveSpaceTelemetryPayload) {
  const now = Date.now();
  storeState = {
    data: payload,
    status: 'live',
    lastUpdatedMs: now,
    clockOffsetMs: Number.isFinite(payload.serverTimeMs) ? payload.serverTimeMs - now : 0,
  };
  notify();
}

async function fetchSnapshotOnce() {
  try {
    const res = await fetch('/api/space/live-snapshot');
    if (!res.ok) return;
    const payload: LiveSpaceTelemetryPayload = await res.json();
    updateFromPayload(payload);
  } catch {
    // Keep last known snapshot until next SSE/poll recovery
  }
}

function startStream() {
  if (typeof window === 'undefined' || eventSource) return;

  storeState = {
    ...storeState,
    status: storeState.data ? 'live' : 'connecting',
  };
  notify();

  // Immediately pull initial snapshot so UI populates before first SSE tick if needed
  if (!storeState.data) {
    void fetchSnapshotOnce();
  }

  try {
    const es = new EventSource('/api/space/live-stream');
    eventSource = es;

    es.addEventListener('telemetry', (evt) => {
      try {
        const parsed: LiveSpaceTelemetryPayload = JSON.parse((evt as MessageEvent).data);
        updateFromPayload(parsed);
      } catch {
        // Ignore malformed frame
      }
    });

    es.addEventListener('heartbeat', () => {
      storeState = {
        ...storeState,
        status: 'live',
        lastUpdatedMs: Date.now(),
      };
      notify();
    });

    es.onopen = () => {
      if (storeState.status !== 'live') {
        storeState = { ...storeState, status: 'live' };
        notify();
      }
    };

    es.onerror = () => {
      storeState = { ...storeState, status: 'reconnecting' };
      notify();
      if (eventSource) {
        eventSource.close();
        eventSource = null;
      }
      if (!reconnectTimeout && listeners.size > 0) {
        reconnectTimeout = setTimeout(() => {
          reconnectTimeout = null;
          if (listeners.size > 0) startStream();
        }, 5000);
      }
    };
  } catch {
    storeState = { ...storeState, status: 'reconnecting' };
    notify();
  }

  if (!fallbackInterval) {
    fallbackInterval = setInterval(() => {
      if (listeners.size > 0 && storeState.status !== 'live') {
        void fetchSnapshotOnce();
      }
    }, 15000);
  }
}

function stopStreamIfIdle() {
  if (listeners.size > 0) return;
  if (eventSource) {
    eventSource.close();
    eventSource = null;
  }
  if (fallbackInterval) {
    clearInterval(fallbackInterval);
    fallbackInterval = null;
  }
  if (reconnectTimeout) {
    clearTimeout(reconnectTimeout);
    reconnectTimeout = null;
  }
}

export function useLiveSpaceTelemetry(): TelemetryStoreState {
  const [state, setState] = useState<TelemetryStoreState>(storeState);

  useEffect(() => {
    listeners.add(setState);
    setState(storeState);
    startStream();
    return () => {
      listeners.delete(setState);
      stopStreamIfIdle();
    };
  }, []);

  return state;
}

export function refreshLiveSpaceTelemetry(): Promise<void> {
  return fetchSnapshotOnce();
}
