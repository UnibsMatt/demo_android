// Peak history of one sensor, in memory only. Values are grouped into 2 s steps that keep
// the highest peak, so 4 hours stay small.

export const CHANNELS = ['X', 'Y', 'Z', 'ADIN'];
export const MAX_AGE = 4 * 60 * 60 * 1000; // sensor data must not be kept for longer
const STEP = 2000;

export const createHistory = () => ({ t: [], X: [], Y: [], Z: [], ADIN: [] });

export function record(h, now, peaks) {
  const t = Math.floor(now / STEP) * STEP;
  const last = h.t.length - 1;
  if (last >= 0 && t <= h.t[last]) {
    for (const c of CHANNELS) if (peaks[c] != null) h[c][last] = Math.max(h[c][last] ?? 0, peaks[c]);
    return;
  }
  h.t.push(t);
  for (const c of CHANNELS) h[c].push(peaks[c] ?? null);
}

export function purge(h, now) {
  let old = 0;
  while (old < h.t.length && h.t[old] < now - MAX_AGE) old++;
  if (old) for (const list of Object.values(h)) list.splice(0, old);
}

// The points to draw between two times, as unbroken lines of [time, value]. Each step along
// the chart shows its highest peak. A pause in the data starts a new line.
export function trend(h, channel, from, to, steps) {
  const size = Math.ceil((to - from) / steps / STEP) * STEP;
  const points = [];
  let group;
  let max = 0;
  for (let i = 0; i < h.t.length; i++) {
    const v = h[channel][i];
    if (h.t[i] < from || v == null) continue;
    max = Math.max(max, v);
    const g = Math.floor(h.t[i] / size);
    const p = points[points.length - 1];
    if (g === group) {
      p[0] = h.t[i];
      p[1] = Math.max(p[1], v);
    } else points.push([h.t[i], v]);
    group = g;
  }

  const gaps = points.slice(1).map((p, i) => p[0] - points[i][0]).sort((a, b) => a - b);
  const pause = Math.max(10000, 5 * (gaps[gaps.length >> 1] ?? 0));
  const lines = [];
  points.forEach((p, i) => {
    if (!i || p[0] - points[i - 1][0] > pause) lines.push([]);
    lines[lines.length - 1].push(p);
  });
  return { lines, max };
}

// Round up to 1, 2 or 5 times a power of ten.
export function niceMax(v) {
  if (!(v > 0)) return 0.01;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 5, 10].find((m) => m * p >= v * 0.9999) * p;
}
