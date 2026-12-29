import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { CHANNELS, niceMax } from './history';
import { colors } from './theme';
import Trend from './Trend';
import { LiveDot, Press } from './ui';
import { supported, useSensors } from './useSensors';

const minutes = 60 * 1000;
const ranges = {
  '10m': { label: '10 min', half: '5 min', ms: 10 * minutes },
  '1h': { label: '1 h', half: '30 min', ms: 60 * minutes },
  '4h': { label: '4 h', half: '2 h', ms: 240 * minutes },
};

function duration(ms) {
  const m = Math.floor(ms / 60000);
  if (m < 1) return `${Math.floor(ms / 1000)} s`;
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return h < 48 ? `${h} h ${m % 60} min` : `${Math.floor(h / 24)} days`;
}

function Field({ label, style, ...props }) {
  return (
    <View style={style}>
      <Text style={styles.muted}>{label}</Text>
      <TextInput
        aria-label={label}
        style={styles.input}
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
        autoCorrect={false}
        {...props}
      />
    </View>
  );
}

function BrokerForm({ settings, update, color, motion, onDone }) {
  const [host, setHost] = useState(settings.brokerHost);
  const [port, setPort] = useState(String(settings.brokerPort));
  const [topic, setTopic] = useState(settings.brokerTopic);
  const [username, setUsername] = useState(settings.brokerUsername);
  const [password, setPassword] = useState(settings.brokerPassword);
  const [error, setError] = useState('');

  const save = () => {
    const name = host.trim().replace(/^(tcp|mqtt):\/\//i, '');
    const number = Number(port);
    if (!name || /[\s/:]/.test(name)) return setError('Enter the address only, such as 192.168.1.10');
    if (!Number.isInteger(number) || number < 1 || number > 65535) return setError('The port must be between 1 and 65535');
    if (!topic.trim()) return setError('Enter a topic, such as iss/#');
    if (password && !username.trim()) return setError('Enter the username that goes with the password');
    update('brokerHost', name);
    update('brokerPort', number);
    update('brokerTopic', topic.trim());
    update('brokerUsername', username.trim());
    update('brokerPassword', password);
    onDone();
  };

  return (
    <View style={styles.form}>
      <View style={styles.pair}>
        <Field label="Broker address" style={{ flex: 1 }} value={host} onChangeText={setHost} placeholder="192.168.1.10" keyboardType="url" />
        <Field label="Port" style={{ width: 92 }} value={port} onChangeText={setPort} keyboardType="number-pad" />
      </View>
      <Field label="Topic" value={topic} onChangeText={setTopic} placeholder="iss/#" />
      <View style={styles.pair}>
        <Field label="Username" style={{ flex: 1 }} value={username} onChangeText={setUsername} placeholder="Optional" autoComplete="off" />
        <Field label="Password" style={{ flex: 1 }} value={password} onChangeText={setPassword} placeholder="Optional" secureTextEntry autoComplete="off" />
      </View>
      {!!error && <Text style={styles.error}>{error}</Text>}
      <Press motion={motion} style={[styles.button, { backgroundColor: color }]} onPress={save}>
        <Text style={styles.buttonText}>Connect</Text>
      </Press>
    </View>
  );
}

function Info({ label, value }) {
  return (
    <View style={styles.info}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

function Sensor({ frame, history, now, rangeKey, onRange, color }) {
  const range = ranges[rangeKey];
  const highest = (channels) => {
    let max = 0;
    history.t.forEach((t, i) => {
      if (t >= now - range.ms) for (const c of channels) max = Math.max(max, history[c][i] ?? 0);
    });
    return niceMax(max);
  };
  // X, Y and Z share one scale, so their heights can be compared.
  const accelerationMax = highest(['X', 'Y', 'Z']);
  const adinMax = highest(['ADIN']);
  const shown = CHANNELS.filter((c) => history[c].some((v) => v != null));
  return (
    <View style={styles.sensor}>
      <View>
        <Text style={styles.label}>{frame.label || 'Unnamed sensor'}</Text>
        <Text style={styles.muted}>{frame.mac}</Text>
      </View>
      <View style={styles.segments} role="radiogroup" aria-label="Time range">
        {Object.entries(ranges).map(([key, { label }]) => (
          <Pressable
            key={key}
            role="radio"
            aria-checked={key === rangeKey}
            style={[styles.segment, key === rangeKey && { backgroundColor: color }]}
            onPress={() => onRange(key)}
          >
            <Text style={[styles.smallText, key === rangeKey && { color: colors.bg }]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {shown.map((c) => (
        <Trend
          key={c}
          name={c}
          unit={c === 'ADIN' ? 'V' : 'g'}
          max={c === 'ADIN' ? adinMax : accelerationMax}
          latest={frame.peaks[c] ?? 0}
          {...{ history, range, now, color }}
        />
      ))}
      <Text style={styles.muted}>
        {shown.length ? 'Peak: the larger of |min| and |max| in each frame.' : 'This sensor sends no X, Y, Z or ADIN data.'}
      </Text>
      <View style={styles.grid}>
        <Info label="Temperature" value={`${frame.temperature.toFixed(1)} °C`} />
        <Info label="Magnetic field" value={`${frame.magneticField.toFixed(1)} µT`} />
        <Info label="Sample rate" value={`${Math.round(frame.sampleRate)} Hz`} />
        <Info label="Samples" value={frame.samples} />
        <Info label="Frame number" value={frame.counter} />
        <Info label="Lost frames" value={frame.lost} />
        <Info label="Sensor uptime" value={duration(frame.uptime)} />
        <Info label="Measured at" value={new Date(frame.timestamp).toLocaleTimeString()} />
      </View>
    </View>
  );
}

export default function Sensors({ settings, update, color, motion }) {
  const { brokerHost: host, brokerPort: port, brokerTopic: topic } = settings;
  const { status, sensors, badFrames, now } = useSensors();
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState(null);

  if (!supported) return <Text style={styles.muted}>Sensor data is only available in the Android app: a browser cannot open MQTT connections.</Text>;
  if (!host || editing) return <BrokerForm {...{ settings, update, color, motion }} onDone={() => setEditing(false)} />;

  const sensor = sensors.find((s) => s.frame.mac === picked) ?? sensors[0];
  const connected = status.state === 'connected';
  const message = {
    connecting: 'Connecting…',
    connected: 'Connected',
    error: `Cannot connect, retrying: ${status.message ?? 'connection lost'}`,
  }[status.state];

  return (
    <View style={styles.page}>
      <View style={styles.status}>
        <LiveDot on={connected} motion={motion} color={color} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.statusText, status.state === 'error' && { color: colors.danger }]} aria-live="polite">{message}</Text>
          <Text style={styles.muted}>{host}:{port}, {topic}</Text>
        </View>
        <Press motion={motion} style={styles.small} onPress={() => setEditing(true)}>
          <Text style={styles.smallText}>Change</Text>
        </Press>
      </View>

      {sensors.length > 1 && (
        <View style={styles.chips}>
          {sensors.map((s) => (
            <Press
              key={s.frame.mac}
              motion={motion}
              aria-selected={s === sensor}
              style={[styles.small, { borderColor: s === sensor ? color : 'transparent' }]}
              onPress={() => setPicked(s.frame.mac)}
            >
              <Text style={styles.smallText}>{s.frame.label || s.frame.mac} <Text style={styles.muted}>{s.frame.mac.slice(-5)}</Text></Text>
            </Press>
          ))}
        </View>
      )}

      {sensor ? <Sensor {...sensor} now={now} rangeKey={settings.range} onRange={(key) => update('range', key)} color={color} /> : connected && <Text style={styles.muted}>Waiting for sensor data…</Text>}
      {badFrames > 0 && <Text style={styles.error}>{badFrames} message(s) could not be read as sensor frames</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: 24 },
  muted: { color: colors.muted, fontSize: 13 },
  error: { color: colors.danger, fontSize: 14 },
  form: { gap: 16 },
  pair: { flexDirection: 'row', gap: 12 },
  input: { marginTop: 6, height: 50, borderRadius: 14, paddingHorizontal: 14, backgroundColor: colors.raised, color: colors.text, fontSize: 16 },
  button: { height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: colors.bg, fontSize: 16, fontWeight: '600' },
  status: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  statusText: { color: colors.text, fontSize: 15 },
  small: { minHeight: 44, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1.5, borderColor: 'transparent', backgroundColor: colors.raised, justifyContent: 'center' },
  smallText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sensor: { gap: 22 },
  segments: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 14, padding: 3 },
  segment: { flex: 1, minHeight: 42, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  label: { color: colors.text, fontSize: 20, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 16 },
  info: { width: '50%' },
  infoValue: { color: colors.text, fontSize: 17, marginTop: 2, fontVariant: ['tabular-nums'] },
});
