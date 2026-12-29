import { useEffect, useRef, useSyncExternalStore } from 'react';
import { AppState, PermissionsAndroid, Platform } from 'react-native';
import mqtt from '../modules/mqtt';
import { createHistory, purge, record } from './history';
import { decodeFrame } from './iss';

export const supported = !!mqtt;

// Everything lives in this memory and is never written to storage: the header of the latest
// frame of each sensor, and its peaks of the last 4 hours at most.
const memory = new Map(); // mac -> { frame, history }
const listeners = new Set();
const empty = { status: { state: 'connecting' }, sensors: [], badFrames: 0, now: Date.now() };
let snapshot = empty;

const publish = (change) => {
  snapshot = {
    ...snapshot,
    ...change,
    now: Date.now(),
    sensors: [...memory.values()].sort((a, b) => a.frame.mac.localeCompare(b.frame.mac)),
  };
  listeners.forEach((l) => l());
};

const purgeAll = () => {
  for (const [mac, { history }] of memory) {
    purge(history, Date.now());
    if (!history.t.length) memory.delete(mac);
  }
};

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useSensors = () => useSyncExternalStore(subscribe, () => snapshot);

const toBytes = (base64) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

// Android 17+ asks before an app may use the local network.
async function allowLocalNetwork() {
  if (Platform.OS === 'android' && Platform.Version >= 37) {
    await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_LOCAL_NETWORK);
  }
}

// Reads from the broker while mounted. Off screen it only goes on if `background` is set;
// otherwise it disconnects and forgets the data, because it could not remove it in time.
export function useSensorFeed({ host, port, topic, username, password, background }) {
  const keep = useRef(background);
  keep.current = background;

  useEffect(() => {
    if (!mqtt || !host) return;
    let mounted = true;
    let connected = false;
    let badFrames = 0;

    const connect = () => {
      connected = true;
      mqtt.connect({ host, port, topic, username, password });
    };
    const forget = () => {
      connected = false;
      mqtt.disconnect();
      memory.clear();
      snapshot = empty;
      publish();
    };

    const subs = [
      mqtt.addListener('onStatus', (status) => publish({ status })),
      // Timers stop in the background, so the native side also calls for the clean-up.
      mqtt.addListener('onTick', purgeAll),
      mqtt.addListener('onMessage', (m) => {
        if (m.topic.endsWith('/json')) return; // iss-sim's optional JSON copy
        try {
          const frame = decodeFrame(toBytes(m.payload));
          const history = memory.get(frame.mac)?.history ?? createHistory();
          record(history, Date.now(), frame.peaks);
          memory.set(frame.mac, { frame, history });
        } catch {
          badFrames++;
        }
      }),
      AppState.addEventListener('change', (s) => {
        if (s === 'background' && !keep.current) forget();
        if (s === 'active') {
          if (!connected) connect();
          purgeAll();
          publish();
        }
      }),
    ];
    const timer = setInterval(() => {
      purgeAll();
      publish({ badFrames });
    }, 1000);

    allowLocalNetwork().catch(() => {}).then(() => mounted && connect());

    return () => {
      mounted = false;
      subs.forEach((s) => s.remove());
      clearInterval(timer);
      forget();
    };
  }, [host, port, topic, username, password]);
}
