import { useCallback, useEffect, useState } from 'react';
import { clearSettings, defaults, loadSettings, saveSetting } from './db';

// storage: 'loading' | 'saved' | 'unavailable' (settings then last for this session only)
export function useSettings() {
  const [settings, setSettings] = useState(defaults);
  const [storage, setStorage] = useState('loading');

  const failed = useCallback((e) => {
    console.warn('Settings database:', e);
    setStorage('unavailable');
  }, []);

  useEffect(() => {
    // Do not hold the app on a blank screen if the database never opens.
    const timer = setTimeout(() => failed(new Error('timed out while opening')), 8000);
    loadSettings()
      .then((s) => {
        setSettings(s);
        setStorage('saved');
      }, failed)
      .finally(() => clearTimeout(timer));
    return () => clearTimeout(timer);
  }, [failed]);

  const update = useCallback(
    (key, value) => {
      setSettings((s) => ({ ...s, [key]: value }));
      saveSetting(key, value).catch(failed);
    },
    [failed]
  );

  const reset = useCallback(() => {
    setSettings(defaults);
    clearSettings().catch(failed);
  }, [failed]);

  return { settings, storage, update, reset };
}
