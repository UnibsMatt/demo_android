import { useEffect, useRef, useState } from 'react';
import { AppState, PermissionsAndroid, Platform } from 'react-native';
import mqtt from '../modules/mqtt';
import { decodeFrame } from './iss';

export const supported = !!mqtt;

// Sensor data must not be kept for more than 4 hours. Only the latest frame of each sensor
// is held, in memory only, and leaving the app clears it.
const MAX_AGE = 4 * 60 * 60 * 1000;
const REFRESH = 250;

const toBytes = (base64) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

// Android 17+ asks before an app may use the local network.
async function allowLocalNetwork() {
  if (Platform.OS === 'android' && Platform.Version >= 37) {
    await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_LOCAL_NETWORK);
  }
}

export function useSensors({ host, port, topic, username, password }) {
  const [status, setStatus] = useState({ state: 'connecting' });
  const [sensors, setSensors] = useState([]);
  const [badFrames, setBadFrames] = useState(0);
  const latest = useRef(new Map());

  useEffect(() => {
    if (!mqtt || !host) return;
    let changed = false;
    let bad = 0;
    let open = true;

    const clear = () => {
      latest.current.clear();
      setSensors([]);
    };
    const connect = () => mqtt.connect({ host, port, topic, username, password });

    const subs = [
      mqtt.addListener('onStatus', setStatus),
      mqtt.addListener('onMessage', (m) => {
        if (m.topic.endsWith('/json')) return; // iss-sim's optional JSON copy
        try {
          const frame = decodeFrame(toBytes(m.payload));
          latest.current.set(frame.mac, { ...frame, receivedAt: Date.now() });
        } catch {
          bad++;
        }
        changed = true;
      }),
      AppState.addEventListener('change', (s) => {
        if (s === 'background') {
          mqtt.disconnect();
          clear();
        } else if (s === 'active') connect();
      }),
    ];

    // Draw at a steady pace, however fast the frames arrive.
    const timer = setInterval(() => {
      for (const [mac, s] of latest.current) {
        if (Date.now() - s.receivedAt > MAX_AGE) {
          latest.current.delete(mac);
          changed = true;
        }
      }
      if (!changed) return;
      changed = false;
      setBadFrames(bad);
      setSensors([...latest.current.values()].sort((a, b) => a.mac.localeCompare(b.mac)));
    }, REFRESH);

    allowLocalNetwork().catch(() => {}).then(() => open && connect());

    return () => {
      open = false;
      subs.forEach((s) => s.remove());
      clearInterval(timer);
      mqtt.disconnect();
      clear();
      setBadFrames(0);
      setStatus({ state: 'connecting' });
    };
  }, [host, port, topic, username, password]);

  return { status, sensors, badFrames };
}
