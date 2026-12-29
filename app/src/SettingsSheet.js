import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { accents, colors, nativeDriver } from './theme';
import { Icon, Press, Toggle } from './ui';

const storageText = {
  loading: 'Opening the settings database…',
  saved: 'Saved on this device in SQLite.',
  unavailable: 'The settings database could not be opened, so changes last only until you close the app. In a browser, check that the app is not open in another tab.',
};

function Row({ title, note, children }) {
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={styles.label}>{title}</Text>
        {note && <Text style={styles.note}>{note}</Text>}
      </View>
      {children}
    </View>
  );
}

export default function SettingsSheet({ open, onClose, settings, update, reset, storage, motion }) {
  const v = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(false);
  const color = accents[settings.accent];

  useEffect(() => {
    if (open) setMounted(true);
    const anim = Animated.timing(v, {
      toValue: open ? 1 : 0,
      duration: motion ? (open ? 380 : 220) : 0,
      easing: open ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: nativeDriver,
    });
    anim.start(({ finished }) => finished && !open && setMounted(false));
    return () => anim.stop();
    // Only opening and closing should run this, not flipping the motion switch.
  }, [open, v]);

  const toggle = (key, label) => (
    <Toggle label={label} value={settings[key]} onChange={(x) => update(key, x)} color={color} motion={motion} />
  );

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: v }]}>
        <Pressable style={{ flex: 1 }} onPress={onClose} aria-label="Close settings" />
      </Animated.View>
      <View style={styles.anchor} pointerEvents="box-none">
        <Animated.View
          style={[styles.sheet, { transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [720, 0] }) }] }]}
        >
          <View style={styles.header}>
            <Text style={styles.heading}>Settings</Text>
            <Press motion={motion} onPress={onClose} aria-label="Close" style={styles.close}>
              <Icon name="close" />
            </Press>
          </View>
          <ScrollView contentContainerStyle={styles.body}>
            <Row title="Accent color">
              <View style={styles.group}>
                {Object.entries(accents).map(([name, hex]) => (
                  <Press
                    key={name}
                    motion={motion}
                    role="radio"
                    aria-checked={settings.accent === name}
                    aria-label={name}
                    onPress={() => update('accent', name)}
                    style={[styles.swatch, { borderColor: settings.accent === name ? hex : 'transparent' }]}
                  >
                    <View style={[styles.swatchFill, { backgroundColor: hex }]} />
                  </Press>
                ))}
              </View>
            </Row>
            <Row title="Data speed">
              <View style={[styles.group, styles.segments]}>
                {['slow', 'normal', 'fast'].map((s) => {
                  const on = settings.speed === s;
                  return (
                    <Pressable
                      key={s}
                      role="radio"
                      aria-checked={on}
                      onPress={() => update('speed', s)}
                      style={[styles.segment, on && { backgroundColor: color }]}
                    >
                      <Text style={[styles.segmentText, on && { color: colors.bg }]}>{s[0].toUpperCase() + s.slice(1)}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </Row>
            <Row title="Simulated location" note="Turn off to use the real GPS">
              {toggle('simulateLocation', 'Simulated location')}
            </Row>
            <Row title="Run in background" note="Keeps reading the sensors and the CPU, with a notification (Android only)">
              {toggle('background', 'Run in background')}
            </Row>
            <Row title="Animations">{toggle('motion', 'Animations')}</Row>
            <Row title="Vibrate on tap">{toggle('haptics', 'Vibrate on tap')}</Row>
            <Text style={[styles.storage, storage === 'unavailable' && { color: colors.danger }]}>{storageText[storage]}</Text>
            <Press motion={motion} onPress={reset} style={styles.reset}>
              <Text style={styles.resetText}>Reset to defaults</Text>
            </Press>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(4,7,6,0.72)' },
  anchor: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '88%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingTop: 20, paddingBottom: 8 },
  heading: { color: colors.text, fontSize: 24, fontWeight: '600' },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 24, paddingBottom: 48 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', gap: 12, minHeight: 66, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  label: { color: colors.text, fontSize: 16 },
  note: { color: colors.muted, fontSize: 13, marginTop: 2 },
  group: { flexDirection: 'row' },
  swatch: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  swatchFill: { width: 26, height: 26, borderRadius: 13 },
  segments: { backgroundColor: colors.raised, borderRadius: 14, padding: 3 },
  segment: { paddingHorizontal: 13, paddingVertical: 10, borderRadius: 11 },
  segmentText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  storage: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 18 },
  reset: { marginTop: 16, height: 50, borderRadius: 16, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  resetText: { color: colors.text, fontSize: 15, fontWeight: '600' },
});
