/**
 * The website's hero (frontend/index.html, css/style.css .hero): the night map
 * of Kigali behind a navy veil, drifting slowly (Ken Burns), with pulsing
 * rings on the pharmacy icons drawn in the map, and a white wave at the bottom.
 *
 * The map is an illustration, not live data: the rings name no pharmacy.
 */
import { Image } from 'expo-image';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

export const INK = '#0f1a3d';
const MAP = require('@/assets/site/kigali-map.jpg');
// The source image is 1672×941; pins are in its pixels (same as the website).
const IMG_W = 1672;
const IMG_H = 941;
const PINS = [
  [1117, 228], [1448, 490], [1082, 508], [770, 410], [862, 268], [690, 80],
  [1322, 258], [1210, 748], [513, 348], [358, 235], [365, 700],
] as const;
// The website shows the map at "center 38%".
const FOCUS_Y = 0.38;

export function KigaliHero({ children, waveColor }: { children: ReactNode; waveColor: string }) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const reduceMotion = useReducedMotion();
  const drift = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    drift.value = withRepeat(withTiming(1, { duration: 38000, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [drift, reduceMotion]);

  const layerStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: 1.02 + drift.value * 0.1 },
      { translateX: -drift.value * (size?.w ?? 0) * 0.015 },
      { translateY: -drift.value * (size?.h ?? 0) * 0.01 },
    ],
  }));

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (!size || size.w !== width || size.h !== height) setSize({ w: width, h: height });
  };

  // "cover" placement of the image, to put the rings on the drawn icons.
  let placement: { scale: number; left: number; top: number } | null = null;
  if (size) {
    const scale = Math.max(size.w / IMG_W, size.h / IMG_H);
    placement = {
      scale,
      left: (size.w - IMG_W * scale) / 2,
      top: (size.h - IMG_H * scale) * FOCUS_Y,
    };
  }

  return (
    <View style={styles.hero} onLayout={onLayout}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Animated.View style={[StyleSheet.absoluteFill, layerStyle]}>
          {/* Always covers the hero, whatever its size; the rings below use
              the same "cover" placement to sit on the drawn icons. */}
          <Image
            source={MAP}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            contentPosition={{ left: '50%', top: `${FOCUS_Y * 100}%` }}
            transition={400}
            accessible={false}
          />
          {placement && !reduceMotion
            ? PINS.map(([x, y], i) => {
                const cx = placement.left + x * placement.scale;
                const cy = placement.top + y * placement.scale;
                if (cx < 8 || cy < 8 || cx > size!.w - 8 || cy > size!.h - 8) return null;
                return <Pulse key={i} x={cx} y={cy} delay={(i % 5) * 450} />;
              })
            : null}
        </Animated.View>
        {/* The navy veil: darker in the middle, where the text is. */}
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <RadialGradient id="veil" cx="50%" cy="42%" rx="75%" ry="60%">
              <Stop offset="0" stopColor={INK} stopOpacity="0.8" />
              <Stop offset="0.55" stopColor={INK} stopOpacity="0.5" />
              <Stop offset="1" stopColor={INK} stopOpacity="0.2" />
            </RadialGradient>
            <LinearGradient id="edges" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={INK} stopOpacity="0.7" />
              <Stop offset="0.2" stopColor={INK} stopOpacity="0" />
              <Stop offset="0.7" stopColor={INK} stopOpacity="0" />
              <Stop offset="1" stopColor={INK} stopOpacity="0.6" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#veil)" />
          <Rect width="100%" height="100%" fill="url(#edges)" />
        </Svg>
      </View>

      <View style={styles.content}>{children}</View>

      <Wave color={waveColor} />
    </View>
  );
}

function Pulse({ x, y, delay }: { x: number; y: number; delay: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(delay, withRepeat(withTiming(1, { duration: 2200, easing: Easing.out(Easing.quad) }), -1, false));
  }, [t, delay]);
  const ring = useAnimatedStyle(() => ({
    opacity: 0.75 * (1 - t.value),
    transform: [{ scale: 0.6 + t.value * 1.9 }],
  }));
  return (
    <View style={[styles.pin, { left: x - 14, top: y - 14 }]}>
      <Animated.View style={[styles.ring, ring]} />
    </View>
  );
}

/** The website's two-layer wave into the page below. */
function Wave({ color }: { color: string }) {
  return (
    <Svg style={styles.wave} viewBox="0 0 1440 120" preserveAspectRatio="none" pointerEvents="none">
      <Path
        d="M0,64 C240,16 480,16 720,64 S1200,112 1440,64 L1440,120 L0,120 Z"
        fill={color}
        opacity={0.35}
      />
      <Path d="M0,88 C240,62 480,62 720,88 S1200,114 1440,88 L1440,120 L0,120 Z" fill={color} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: INK, overflow: 'hidden' },
  content: { zIndex: 2, paddingBottom: 72 },
  pin: { position: 'absolute', width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  ring: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#3ad07f',
    backgroundColor: 'rgba(58,208,127,0.15)',
  },
  wave: { position: 'absolute', left: 0, right: 0, bottom: -1, height: 56, zIndex: 3 },
});
