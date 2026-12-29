import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, ScrollView, StyleSheet, Text, useWindowDimensions, Vibration, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import vibrator from './modules/vibrator';
import ActionRow from './src/ActionRow';
import Chart, { Sparkline } from './src/Chart';
import Sensors from './src/Sensors';
import SettingsSheet from './src/SettingsSheet';
import { metrics, speeds, useSimulatedPosition, useSimulator } from './src/simulator';
import { accents, colors } from './src/theme';
import { Icon, LiveDot, Press, Rise } from './src/ui';
import { useSensorFeed } from './src/useSensors';
import { useSettings } from './src/useSettings';

const web = Platform.OS === 'web';

// Show notifications even while the app is open.
if (!web) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

async function sendNotification() {
  const content = { title: 'POC', body: 'Hello from the app!' };
  if (web) {
    // expo-notifications cannot schedule in a browser, so use the browser's own API.
    if (!('Notification' in window)) throw new Error('This browser has no notifications');
    if ((await window.Notification.requestPermission()) !== 'granted') throw new Error('Notification permission denied');
    new window.Notification(content.title, { body: content.body });
    return;
  }
  // Android 13+ needs a channel before it shows the permission prompt.
  await Notifications.setNotificationChannelAsync('default', {
    name: 'Default',
    importance: Notifications.AndroidImportance.HIGH,
  });
  const { granted } = await Notifications.requestPermissionsAsync();
  if (!granted) throw new Error('Notification permission denied');
  await Notifications.scheduleNotificationAsync({ content, trigger: { channelId: 'default' } }); // send now
}

async function realPosition() {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) throw new Error('Location permission denied');
  return (await Location.getCurrentPositionAsync()).coords;
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => sub?.remove();
  }, []);
  return reduced;
}

export default function App() {
  const store = useSettings();
  // Wait for the saved settings so the app does not flash the defaults first.
  return (
    <SafeAreaProvider style={styles.root}>
      <StatusBar style="light" />
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        {store.storage !== 'loading' && <Dashboard {...store} />}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function Dashboard({ settings, storage, update, reset }) {
  const wide = useWindowDimensions().width >= 900;
  const reducedMotion = useReducedMotion();
  const motion = settings.motion && !reducedMotion;
  const color = accents[settings.accent];
  const interval = speeds[settings.speed];
  const metric = metrics[settings.metric];
  const phone = settings.view === 'phone';

  const { series, tick, spike } = useSimulator({
    live: settings.live,
    interval,
    background: settings.background,
    reading: !!settings.brokerHost,
  });
  useSensorFeed({
    host: settings.brokerHost,
    port: settings.brokerPort,
    topic: settings.brokerTopic,
    username: settings.brokerUsername,
    password: settings.brokerPassword,
    background: settings.background,
  });
  const simulatedPosition = useSimulatedPosition();

  // The background monitor also runs without this permission, but its notification stays hidden.
  useEffect(() => {
    if (!web && settings.background) Notifications.requestPermissionsAsync().catch(() => {});
  }, [settings.background]);

  const [sheet, setSheet] = useState(false);
  const [results, setResults] = useState({});

  const tap = () => settings.haptics && Vibration.vibrate(12);
  const report = (key, detail, error = false) => setResults((r) => ({ ...r, [key]: { detail, error } }));

  // Run an action and show its result, or its error, in its own row.
  const run = (key, action) => async () => {
    try {
      await action();
    } catch (e) {
      report(key, e.message, true);
    }
  };

  const vibrate = run('vibrate', async () => {
    if (web && !navigator.vibrate) throw new Error('This browser cannot vibrate');
    if (!vibrator) Vibration.vibrate(500);
    else if (!vibrator.vibrate(500)) throw new Error('This device has no vibrator');
    report('vibrate', 'Vibration sent');
  });

  const notify = run('notify', async () => {
    await sendNotification();
    report('notify', 'Notification sent');
  });

  const locate = run('locate', async () => {
    const simulated = settings.simulateLocation;
    report('locate', 'Locating…');
    const c = await (simulated ? simulatedPosition() : realPosition());
    report(
      'locate',
      `${c.latitude.toFixed(5)}, ${c.longitude.toFixed(5)} (±${Math.round(c.accuracy)} m)${simulated ? ', simulated' : ''}`
    );
  });

  const row = (key, idle) => ({ detail: idle, ...results[key], color, motion });

  return (
    <>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.page, wide && styles.pageWide]}>
        <Rise motion={motion} style={styles.header}>
          <View>
            <Text style={styles.title} role="heading">Android POC</Text>
            {phone && <View style={styles.live}>
              <LiveDot on={settings.live} motion={motion} color={color} />
              <Text style={styles.muted}>{`${metric.real ? 'Real' : 'Simulated'} data, ${settings.live ? 'live' : 'paused'}`}</Text>
            </View>}
          </View>
          <Press motion={motion} aria-label="Settings" style={styles.round} onPress={() => { tap(); setSheet(true); }}>
            <Icon name="sliders" />
          </Press>
        </Rise>

        <View style={styles.tabs}>
          {[['sensors', 'Sensors'], ['phone', 'Phone']].map(([key, label]) => (
            <Press
              key={key}
              motion={motion}
              role="tab"
              aria-selected={settings.view === key}
              outerStyle={styles.grow}
              style={[styles.tab, settings.view === key && { backgroundColor: color }]}
              onPress={() => { tap(); update('view', key); }}
            >
              <Text style={[styles.buttonText, settings.view === key && { color: colors.bg }]}>{label}</Text>
            </Press>
          ))}
        </View>

        {!phone && <Sensors {...{ settings, update, color, motion }} />}

        {phone && <View style={[styles.columns, wide && styles.columnsWide]}>
          <Rise motion={motion} delay={90} style={wide && styles.main}>
            <Text style={styles.muted}>{metric.label}</Text>
            <Chart key={settings.metric} data={series[settings.metric]} tick={tick} metric={metric} interval={interval} motion={motion} color={color} />
            <View style={styles.controls}>
              <Press motion={motion} outerStyle={styles.grow} style={[styles.button, { backgroundColor: color }]} onPress={() => { tap(); update('live', !settings.live); }}>
                <Icon name={settings.live ? 'pause' : 'play'} color={colors.bg} size={18} />
                <Text style={[styles.buttonText, { color: colors.bg }]}>{settings.live ? 'Pause' : 'Resume'}</Text>
              </Press>
              {!metric.real && (
                <Press motion={motion} outerStyle={styles.grow} style={styles.button} onPress={() => { tap(); spike(settings.metric); }}>
                  <Icon name="bolt" color={color} size={18} />
                  <Text style={styles.buttonText}>Add spike</Text>
                </Press>
              )}
            </View>
          </Rise>

          <View style={[styles.side, wide && styles.sideWide]}>
            <Rise motion={motion} delay={180} style={styles.tiles}>
              {Object.entries(metrics).map(([key, m]) => {
                const on = key === settings.metric;
                const value = series[key][series[key].length - 1];
                return (
                  <Press
                    key={key}
                    motion={motion}
                    aria-label={`Show ${m.label}`}
                    aria-selected={on}
                    outerStyle={styles.grow}
                    style={[styles.tile, on && { borderColor: color }]}
                    onPress={() => { tap(); update('metric', key); }}
                  >
                    <Text style={styles.tileLabel} numberOfLines={1}>{m.label}</Text>
                    <Text style={styles.tileValue} numberOfLines={1}>
                      {value.toFixed(0)}<Text style={styles.tileUnit}> {m.unit}</Text>
                    </Text>
                    <Sparkline data={series[key]} metric={m} color={on ? color : colors.muted} />
                  </Press>
                );
              })}
            </Rise>

            <Rise motion={motion} delay={270}>
              <ActionRow icon="vibrate" move="shake" title="Vibrate" onPress={vibrate} {...row('vibrate', 'Buzz the phone')} />
              <ActionRow icon="bell" move="swing" title="Send notification" onPress={notify} {...row('notify', 'Post a test message')} />
              <ActionRow
                icon="pin"
                move="drop"
                title="Get position"
                onPress={locate}
                last
                {...row('locate', settings.simulateLocation ? 'Uses a simulated location' : 'Uses the real GPS')}
              />
            </Rise>
          </View>
        </View>}
      </ScrollView>
      <SettingsSheet open={sheet} onClose={() => setSheet(false)} {...{ settings, storage, update, reset, motion }} />
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  safe: { flex: 1, overflow: 'hidden' },
  page: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 56,
    gap: 28,
  },
  pageWide: { maxWidth: 1120, paddingHorizontal: 40, paddingTop: 48, gap: 48 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: colors.text, fontSize: 24, fontWeight: '700', letterSpacing: -0.4 },
  live: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 4 },
  muted: { color: colors.muted, fontSize: 14 },
  round: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  tabs: { flexDirection: 'row', padding: 4, borderRadius: 18, backgroundColor: colors.surface },
  tab: { height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  columns: { gap: 28 },
  columnsWide: { flexDirection: 'row', gap: 64 },
  main: { flex: 3 },
  side: { gap: 16 },
  sideWide: { flex: 2 },
  controls: { flexDirection: 'row', gap: 12, marginTop: 18 },
  grow: { flex: 1 },
  button: { height: 52, borderRadius: 18, backgroundColor: colors.raised, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: colors.text, fontSize: 16, fontWeight: '600' },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { backgroundColor: colors.surface, borderRadius: 18, borderWidth: 1.5, borderColor: 'transparent', padding: 12, gap: 6, overflow: 'hidden' },
  tileLabel: { color: colors.muted, fontSize: 12 },
  tileValue: { color: colors.text, fontSize: 21, fontWeight: '600', fontVariant: ['tabular-nums'] },
  tileUnit: { color: colors.muted, fontSize: 12, fontWeight: '400' },
});
