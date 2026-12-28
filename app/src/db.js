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
};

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
  return { ...defaults, ...saved };
}

export async function saveSetting(key, value) {
  const db = await open();
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, JSON.stringify(value)]
  );
}

export async function clearSettings() {
  const db = await open();
  await db.runAsync('DELETE FROM settings');
}
