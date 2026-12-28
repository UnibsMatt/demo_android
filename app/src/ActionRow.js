import { useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { colors, nativeDriver } from './theme';
import { Icon, Press } from './ui';

// Each action's icon moves like the thing it does.
const moves = {
  shake: (v) => ({
    transform: [{ translateX: v.interpolate({ inputRange: [0, 0.15, 0.3, 0.45, 0.6, 0.8, 1], outputRange: [0, -4, 4, -4, 3, -2, 0] }) }],
  }),
  swing: (v) => ({
    transform: [{ rotate: v.interpolate({ inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1], outputRange: ['0deg', '22deg', '-18deg', '12deg', '-6deg', '0deg'] }) }],
  }),
  drop: (v) => ({
    transform: [{ translateY: v.interpolate({ inputRange: [0, 0.35, 0.65, 0.82, 1], outputRange: [0, -9, 0, -3, 0] }) }],
  }),
};

export default function ActionRow({ icon, move, title, detail, error, onPress, color, motion, last }) {
  const v = useRef(new Animated.Value(0)).current;
  const press = () => {
    if (motion) {
      v.setValue(0);
      Animated.timing(v, { toValue: 1, duration: 600, easing: Easing.linear, useNativeDriver: nativeDriver }).start();
    }
    onPress();
  };
  const ripple = {
    opacity: v.interpolate({ inputRange: [0, 0.01, 1], outputRange: [0, 0.5, 0] }),
    transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.6] }) }],
  };
  return (
    <Press motion={motion} onPress={press} style={[styles.row, !last && styles.divider]}>
      <View style={styles.badge}>
        <Animated.View style={[styles.badge, styles.ripple, { borderColor: color }, ripple]} />
        <Animated.View style={moves[move](v)}>
          <Icon name={icon} color={color} />
        </Animated.View>
      </View>
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        <Text style={[styles.detail, error && { color: colors.danger }]} aria-live="polite">{detail}</Text>
      </View>
    </Press>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.line },
  badge: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  ripple: { position: 'absolute', backgroundColor: 'transparent', borderWidth: 2 },
  text: { flex: 1, gap: 2 },
  title: { color: colors.text, fontSize: 16, fontWeight: '600' },
  detail: { color: colors.muted, fontSize: 14, lineHeight: 19 },
});
