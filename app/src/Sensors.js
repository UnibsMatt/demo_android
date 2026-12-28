import { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from './theme';
import { LiveDot, Press } from './ui';
import { supported, useSensors } from './useSensors';
import Waveform, { niceSpan, stats } from './Waveform';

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

function Sensor({ frame, color }) {
  const axisStats = useMemo(() => frame.axes.map(stats), [frame]);
  const span = niceSpan(Math.max(0, ...axisStats.map((s) => s.peak)));
  return (
    <View style={styles.sensor}>
      <View>
        <Text style={styles.label}>{frame.label || 'Unnamed sensor'}</Text>
        <Text style={styles.muted}>{frame.mac}</Text>
      </View>
      {frame.axes.map((axis, i) => (
        <Waveform key={axis.name} axis={axis} stat={axisStats[i]} span={span} color={color} />
      ))}
      <Text style={styles.muted}>
        {frame.axes.length
          ? `Each strip: ${(frame.duration * 1000).toFixed(0)} ms wide, ±${span} g around the average`
          : 'This sensor sends no X, Y or Z data'}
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
  const { status, sensors, badFrames } = useSensors({ host, port, topic, username: settings.brokerUsername, password: settings.brokerPassword });
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState(null);

  if (!supported) return <Text style={styles.muted}>Sensor data is only available in the Android app: a browser cannot open MQTT connections.</Text>;
  if (!host || editing) return <BrokerForm {...{ settings, update, color, motion }} onDone={() => setEditing(false)} />;

  const frame = sensors.find((s) => s.mac === picked) ?? sensors[0];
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
              key={s.mac}
              motion={motion}
              aria-selected={s === frame}
              style={[styles.small, { borderColor: s === frame ? color : 'transparent' }]}
              onPress={() => setPicked(s.mac)}
            >
              <Text style={styles.smallText}>{s.label || s.mac} <Text style={styles.muted}>{s.mac.slice(-5)}</Text></Text>
            </Press>
          ))}
        </View>
      )}

      {frame ? <Sensor frame={frame} color={color} /> : connected && <Text style={styles.muted}>Waiting for sensor data…</Text>}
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
  sensor: { gap: 18 },
  label: { color: colors.text, fontSize: 20, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 16 },
  info: { width: '50%' },
  infoValue: { color: colors.text, fontSize: 17, marginTop: 2, fontVariant: ['tabular-nums'] },
});
