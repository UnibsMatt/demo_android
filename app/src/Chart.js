import { useEffect, useReducer, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { colors } from './theme';

const H = 200;
const TOP = 14;
const BOTTOM = 10;
const HEAD = 16; // room for the glowing dot on the right

const smooth = (t) => t * t * (3 - 2 * t);
// x along a bezier whose control points both sit at half width
const bezierX = (t) => 1.5 * t * (1 - t) + t * t * t;

function solveT(p) {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    if (bezierX(mid) < p) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

const scaleY = (m, h, top, bottom) => (v) =>
  h - bottom - ((v - m.min) / (m.max - m.min)) * (h - top - bottom);

function curve(points) {
  let d = `M${points[0][0]},${points[0][1]}`;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const mid = (x0 + x1) / 2;
    d += `C${mid},${y0} ${mid},${y1} ${x1},${y1}`;
  }
  return d;
}

export function Sparkline({ data, metric, color, width = 72, height = 26 }) {
  const y = scaleY(metric, height, 2, 2);
  const recent = data.slice(-14);
  const pts = recent.map((v, i) => [(i * width) / (recent.length - 1), y(v)]);
  return (
    <Svg width={width} height={height}>
      <Path d={curve(pts)} stroke={color} strokeWidth={1.75} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

// Scrolls continuously: each new point slides in over one interval, and the line
// is drawn exactly up to the dot, so the dot rides the curve.
export default function Chart({ data, tick, metric, interval, motion, color }) {
  const [width, setWidth] = useState(0);
  const [, redraw] = useReducer((n) => n + 1, 0);
  const clock = useRef({ tick, start: -Infinity });

  // Set during render so the first frame of a new tick is already in the right place.
  if (clock.current.tick !== tick) clock.current = { tick, start: performance.now() };

  const now = performance.now();
  const p = motion ? Math.min(1, (now - clock.current.start) / interval) : 1;

  useEffect(() => {
    if (!motion) return;
    let id;
    const frame = () => {
      redraw();
      if (performance.now() - clock.current.start < interval) id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [tick, motion, interval]);

  const n = data.length;
  const t = solveT(p);
  const prev = data[n - 2];
  const value = prev + (data[n - 1] - prev) * smooth(t);

  let chart = null;
  if (width) {
    const y = scaleY(metric, H, TOP, BOTTOM);
    const right = width - HEAD;
    const step = right / (n - 3);
    const x = (i) => right - (n - 2 - i + p) * step;
    const settled = data.slice(0, -1).map((v, i) => [x(i), y(v)]);
    // Split the last bezier at t (de Casteljau).
    const x0 = x(n - 2);
    const y0 = y(prev);
    const y1 = y(data[n - 1]);
    const headY = y(value);
    const c1x = x0 + (step / 2) * t;
    const c2x = x0 + step * (t * (1 - t) + 0.5 * t * t);
    const c2y = y0 + (y1 - y0) * t * t;
    const line = `${curve(settled)}C${c1x},${y0} ${c2x},${c2y} ${right},${headY}`;
    const halo = motion ? 9 + 3 * Math.sin(now / 260) : 9;

    chart = (
      <Svg width={width} height={H}>
        <Defs>
          <LinearGradient id="area" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity={0.32} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        {[0, 0.5, 1].map((f) => {
          const gy = TOP + f * (H - TOP - BOTTOM);
          return <Line key={f} x1={0} x2={width} y1={gy} y2={gy} stroke={colors.line} strokeWidth={1} />;
        })}
        <Path d={`${line}L${right},${H - BOTTOM}L${settled[0][0]},${H - BOTTOM}Z`} fill="url(#area)" />
        <Path d={line} stroke={color} strokeWidth={2.5} fill="none" strokeLinecap="round" />
        <Circle cx={right} cy={headY} r={halo} fill={color} fillOpacity={0.22} />
        <Circle cx={right} cy={headY} r={4.5} fill={color} />
      </Svg>
    );
  }

  return (
    <View>
      <View style={styles.reading}>
        <Text style={styles.value}>{value.toFixed(metric.digits)}</Text>
        <Text style={styles.unit}>{metric.unit}</Text>
      </View>
      <View style={styles.plot} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {chart}
        <Text style={[styles.scale, { top: TOP + 3 }]}>{metric.max}</Text>
        <Text style={[styles.scale, { bottom: BOTTOM + 3 }]}>{metric.min}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  reading: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 8 },
  value: {
    color: colors.text,
    fontSize: 64,
    lineHeight: 70,
    fontWeight: '300',
    letterSpacing: -2,
    fontVariant: ['tabular-nums'],
  },
  unit: { color: colors.muted, fontSize: 18 },
  plot: { height: H, overflow: 'hidden' },
  scale: { position: 'absolute', left: 0, color: colors.muted, fontSize: 11 },
});
