import { memo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { colors } from './theme';

const H = 84;

// Average, and the vibration around it. The average is mostly gravity.
export function stats({ g }) {
  let sum = 0;
  for (const v of g) sum += v;
  const mean = g.length ? sum / g.length : 0;
  let squares = 0;
  let peak = 0;
  for (const v of g) {
    squares += (v - mean) ** 2;
    peak = Math.max(peak, Math.abs(v - mean));
  }
  return { mean, peak, rms: g.length ? Math.sqrt(squares / g.length) : 0 };
}

// Three decimals, without a "-0.000".
const fmt = (v) => v.toFixed(3).replace(/^-(0\.000)$/, '$1');

// Round up to 1, 2 or 5 times a power of ten.
export function niceSpan(v) {
  if (!(v > 0)) return 0.01;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 5, 10].find((m) => m * p >= v * 0.9999) * p;
}

// With more samples than pixels, draw each pixel column from its lowest to its highest
// sample, so short peaks stay visible.
function path(g, width, y) {
  const columns = Math.min(g.length, Math.floor(width));
  let d = '';
  for (let c = 0; c < columns; c++) {
    let lo = Infinity;
    let hi = -Infinity;
    const to = Math.floor(((c + 1) * g.length) / columns);
    for (let i = Math.floor((c * g.length) / columns); i < to; i++) {
      if (g[i] < lo) lo = g[i];
      if (g[i] > hi) hi = g[i];
    }
    const x = columns > 1 ? ((c * width) / (columns - 1)).toFixed(1) : 0;
    d += `${c ? 'L' : 'M'}${x},${y(hi).toFixed(1)}`;
    if (lo !== hi) d += `L${x},${y(lo).toFixed(1)}`;
  }
  return d;
}

// One axis. It is centred on its own average; all axes share the same span, so their
// heights can be compared.
export default memo(function Waveform({ axis, stat, span, color }) {
  const [width, setWidth] = useState(0);
  const y = (v) => H / 2 - ((v - stat.mean) / span) * (H / 2 - 3);
  return (
    <View
      accessible
      aria-label={`${axis.name} axis, RMS ${fmt(stat.rms)} g, peak ${fmt(stat.peak)} g, average ${fmt(stat.mean)} g`}
    >
      <View style={styles.head}>
        <Text style={styles.name}>{axis.name}</Text>
        <Text style={styles.stat}>RMS <Text style={styles.number}>{fmt(stat.rms)}</Text></Text>
        <Text style={styles.stat}>Peak <Text style={styles.number}>{fmt(stat.peak)}</Text></Text>
        <Text style={styles.stat}>Avg <Text style={styles.number}>{fmt(stat.mean)}</Text> g</Text>
      </View>
      <View style={styles.plot} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && (
          <Svg width={width} height={H}>
            <Line x1={0} x2={width} y1={H / 2} y2={H / 2} stroke={colors.line} strokeWidth={1} />
            <Path d={path(axis.g, width, y)} stroke={color} strokeWidth={1.5} strokeLinejoin="round" fill="none" />
          </Svg>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'baseline', gap: 14, marginBottom: 6 },
  name: { color: colors.text, fontSize: 18, fontWeight: '700', width: 18 },
  stat: { color: colors.muted, fontSize: 13 },
  number: { color: colors.text, fontVariant: ['tabular-nums'] },
  plot: { height: H, backgroundColor: colors.surface, borderRadius: 10, overflow: 'hidden' },
});
