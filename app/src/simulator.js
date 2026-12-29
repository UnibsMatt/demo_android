import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import cpu from '../modules/cpu-monitor';

export const POINTS = 32;
export const speeds = { slow: 2400, normal: 1200, fast: 500 };

export const metrics = {
  temp: { label: 'Temperature', unit: '°C', min: 20, max: 90, base: 46, noise: 7, digits: 1 },
  net: { label: 'Network', unit: 'Mb/s', min: 0, max: 200, base: 84, noise: 38, digits: 0 },
  load: {
    // Android does not let apps read the load of the whole phone, so name what is really measured.
    label: !cpu ? 'CPU load' : cpu.source === 'clock' ? 'CPU clock' : 'App CPU',
    real: !!cpu,
    unit: '%',
    min: 0,
    max: 100,
    base: 38,
    noise: 18,
    digits: cpu ? 1 : 0,
  },
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// A random walk that drifts back to its base, so it wanders but never sticks to an edge.
function nextValue(m, prev, spike) {
  if (spike) return m.max - (m.max - m.min) * (0.03 + Math.random() * 0.07);
  const v = prev + (m.base - prev) * 0.22 + (Math.random() - 0.5) * 2 * m.noise;
  return clamp(v, m.min + (m.max - m.min) * 0.04, m.max);
}

// The last readings of the background service, padded at the start if there are few.
function cpuSeries() {
  const h = cpu.history().slice(-POINTS);
  if (!h.length) h.push(cpu.read());
  return [...Array(POINTS - h.length).fill(h[0]), ...h];
}

function seed(m) {
  if (m.real) return cpuSeries();
  const out = [m.base];
  while (out.length < POINTS) out.push(nextValue(m, out[out.length - 1]));
  return out;
}

const mapMetrics = (fn) => Object.fromEntries(Object.keys(metrics).map((k) => [k, fn(k)]));

export function useSimulator({ live, interval, background, reading }) {
  const [state, setState] = useState(() => ({ tick: 0, series: mapMetrics((k) => seed(metrics[k])) }));

  const step = useCallback((spikeKey) => {
    const reading = cpu?.read();
    setState(({ tick, series }) => ({
      tick: tick + 1,
      series: mapMetrics((k) => {
        const s = series[k];
        if (metrics[k].real) return [...s.slice(1), reading];
        return [...s.slice(1), nextValue(metrics[k], s[s.length - 1], k === spikeKey)];
      }),
    }));
  }, []);

  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => step(), interval);
    return () => clearInterval(id);
  }, [live, interval, step]);

  // Timers stop in the background, so there a native service does the sampling. It also keeps
  // the app alive for reading sensors, even if this chart is paused.
  const service = !!cpu && background && (live || reading);
  const sampling = service && live;
  useEffect(() => {
    if (!service) return;
    cpu.start(interval);
    return () => cpu.stop();
  }, [service, interval]);

  // Back on screen: show what the service recorded meanwhile.
  useEffect(() => {
    if (!sampling) return;
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active' || !cpu.history().length) return;
      setState(({ tick, series }) => ({ tick: tick + 1, series: { ...series, load: cpuSeries() } }));
    });
    return () => sub.remove();
  }, [sampling]);

  return { ...state, spike: step };
}

// Simulated GPS: a slow walk around central Lisbon.
export function useSimulatedPosition() {
  const pos = useRef({ latitude: 38.7139, longitude: -9.1394 });
  return useCallback(async () => {
    await new Promise((r) => setTimeout(r, 1100));
    const move = () => (Math.random() - 0.5) * 0.002;
    pos.current = {
      latitude: pos.current.latitude + move(),
      longitude: pos.current.longitude + move(),
    };
    return { ...pos.current, accuracy: 4 + Math.random() * 12 };
  }, []);
}
