import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, nativeDriver } from './theme';

const paths = {
  vibrate: 'M9 4h6a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM4.5 8v8M1.5 10v4M19.5 8v8M22.5 10v4',
  bell: 'M6 10a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 15 6 10zM10 20a2.2 2.2 0 0 0 4 0',
  pin: 'M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.5a2 2 0 1 0 0-5 2 2 0 0 0 0 5zM9 19.5a2 2 0 1 0 0-5 2 2 0 0 0 0 5z',
  pause: 'M8 5v14M16 5v14',
  play: 'M8 5l11 7-11 7z',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6z',
  close: 'M6 6l12 12M18 6L6 18',
};

export function Icon({ name, color = colors.text, size = 22 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={paths[name]} stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

// A Pressable that dips slightly while held.
export function Press({ children, style, outerStyle, motion = true, ...props }) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (toValue) => () =>
    motion && Animated.spring(scale, { toValue, speed: 40, bounciness: 8, useNativeDriver: nativeDriver }).start();
  return (
    <Animated.View style={[outerStyle, { transform: [{ scale }] }]}>
      <Pressable role="button" onPressIn={to(0.96)} onPressOut={to(1)} style={style} {...props}>
        {children}
      </Pressable>
    </Animated.View>
  );
}

// Fades and lifts its children in once, after `delay`.
export function Rise({ children, delay = 0, motion, style }) {
  const v = useRef(new Animated.Value(motion ? 0 : 1)).current;
  useEffect(() => {
    Animated.timing(v, {
      toValue: 1,
      delay,
      duration: 520,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: nativeDriver,
    }).start();
  }, [v, delay]);
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [22, 0] });
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY }] }]}>{children}</Animated.View>;
}

export function LiveDot({ on, motion, color }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    v.setValue(0);
    if (!on || !motion) return;
    const loop = Animated.loop(
      Animated.timing(v, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: nativeDriver })
    );
    loop.start();
    return () => loop.stop();
  }, [on, motion, v]);
  const ring = {
    opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
    transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 2.8] }) }],
  };
  const backgroundColor = on ? color : colors.muted;
  return (
    <View style={styles.dot}>
      {on && motion && <Animated.View style={[styles.dot, styles.ring, { backgroundColor }, ring]} />}
      <View style={[styles.dot, { backgroundColor }]} />
    </View>
  );
}

export function Toggle({ value, onChange, label, color, motion }) {
  const v = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    if (!motion) return v.setValue(value ? 1 : 0);
    Animated.spring(v, { toValue: value ? 1 : 0, speed: 20, bounciness: 7, useNativeDriver: nativeDriver }).start();
  }, [value, motion, v]);
  return (
    <Pressable role="switch" aria-checked={value} aria-label={label} hitSlop={10} onPress={() => onChange(!value)}>
      <View style={styles.track}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color, opacity: v }]} />
        <Animated.View
          style={[
            styles.knob,
            { transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, 20] }) }] },
          ]}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dot: { width: 8, height: 8, borderRadius: 4 },
  ring: { position: 'absolute' },
  track: { width: 48, height: 28, borderRadius: 14, backgroundColor: '#46524D', overflow: 'hidden', padding: 3 },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff' },
});
