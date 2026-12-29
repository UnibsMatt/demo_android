import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { trend } from './history';
import { colors } from './theme';

const H = 104;
const TOP = 8;
const BOTTOM = 6;
const LEFT = 42; // room for the value labels
const RIGHT = 6;

const digits = (max) => (max >= 10 ? 0 : max >= 1 ? 1 : max >= 0.1 ? 2 : 3);

// The peaks of one channel over time. The right edge is now, so the line slides left.
export default function Trend({ name, unit, history, latest, range, now, max, color }) {
  const [width, setWidth] = useState(0);
  const plot = width - LEFT - RIGHT;
  const from = now - range.ms;
  const x = (t) => LEFT + ((t - from) / range.ms) * plot;
  const y = (v) => H - BOTTOM - (v / max) * (H - TOP - BOTTOM);
  const { lines, max: highest } = plot > 0 ? trend(history, name, from, now, plot / 2) : { lines: [], max: 0 };

  return (
    <View
      accessible
      aria-label={`${name}, latest peak ${latest.toFixed(3)} ${unit}, highest ${highest.toFixed(3)} ${unit} in the last ${range.label}`}
    >
      <View style={styles.head}>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.stat}>Peak <Text style={styles.number}>{latest.toFixed(3)}</Text> {unit}</Text>
        <Text style={styles.stat}>Highest <Text style={styles.number}>{highest.toFixed(3)}</Text> {unit}</Text>
      </View>
      <View style={styles.plot} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {plot > 0 && (
          <Svg width={width} height={H}>
            {[0, 0.5, 1].map((f) => (
              <Line key={f} x1={LEFT} x2={width - RIGHT} y1={y(f * max)} y2={y(f * max)} stroke={colors.line} strokeWidth={1} />
            ))}
            {[0, 0.5, 1].map((f) => (
              <SvgText key={f} x={LEFT - 6} y={y(f * max) + 4} fontSize={11} fill={colors.muted} textAnchor="end">
                {f ? (f * max).toFixed(digits(max)) : '0'}
              </SvgText>
            ))}
            <Line x1={LEFT + plot / 2} x2={LEFT + plot / 2} y1={TOP} y2={H - BOTTOM} stroke={colors.line} strokeWidth={1} />
            {lines.map((line) =>
              line.length === 1 ? (
                <Circle key={line[0][0]} cx={x(line[0][0])} cy={y(line[0][1])} r={2} fill={color} />
              ) : (
                <Path
                  key={line[0][0]}
                  d={line.map(([t, v], i) => `${i ? 'L' : 'M'}${x(t).toFixed(1)},${y(v).toFixed(1)}`).join('')}
                  stroke={color}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  fill="none"
                />
              )
            )}
          </Svg>
        )}
      </View>
      <View style={styles.times}>
        <Text style={styles.time}>{range.label} ago</Text>
        <Text style={[styles.time, { textAlign: 'center' }]}>{range.half} ago</Text>
        <Text style={[styles.time, { textAlign: 'right' }]}>now</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'baseline', gap: 14, marginBottom: 6 },
  name: { color: colors.text, fontSize: 18, fontWeight: '700' },
  stat: { color: colors.muted, fontSize: 13 },
  number: { color: colors.text, fontVariant: ['tabular-nums'] },
  plot: { height: H },
  times: { flexDirection: 'row', marginLeft: LEFT, marginRight: RIGHT, marginTop: 4 },
  time: { flex: 1, color: colors.muted, fontSize: 11 },
});
