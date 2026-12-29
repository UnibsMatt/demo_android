import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';

export const defaults = {
  accent: 'amber',
  speed: 'normal',
  metric: 'temp',
  live: true,
  motion: true,
  haptics: true,
  simulateLocation: true,
  background: true,
  view: 'sensors',
  range: '10m',
  brokerHost: '',
  brokerPort: 1883,
  brokerTopic: 'iss/#',
  brokerUsername: '',
  brokerPassword: '',
};

// The password goes into Android's encrypted storage, never into the database.
const SECRET = 'brokerPassword';
const secure = Platform.OS !== 'web';

let opening;

const open = () => {
  opening ??= (async () => {
    const db = await SQLite.openDatabaseAsync('settings.db');
    await db.execAsync(
      'CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);'
    );
    return db;
  })();
  return opening;
};

export async function loadSettings() {
  const db = await open();
  const rows = await db.getAllAsync('SELECT key, value FROM settings');
  const saved = Object.fromEntries(
    rows.filter((r) => r.key in defaults).map((r) => [r.key, JSON.parse(r.value)])
  );
  // An unreadable password must not cost the user the other settings.
  const password = secure ? await SecureStore.getItemAsync(SECRET).catch(() => null) : null;
  return { ...defaults, ...saved, [SECRET]: password ?? '' };
}

export async function saveSetting(key, value) {
  if (key === SECRET) {
    if (!secure) return;
    return value ? SecureStore.setItemAsync(SECRET, value) : SecureStore.deleteItemAsync(SECRET);
  }
  const db = await open();
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, JSON.stringify(value)]
  );
}

export async function clearSettings() {
  const db = await open();
  await db.runAsync('DELETE FROM settings');
  if (secure) await SecureStore.deleteItemAsync(SECRET);
}
