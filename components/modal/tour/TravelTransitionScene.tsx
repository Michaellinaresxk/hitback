import React, { useEffect, useMemo, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Canvas, Circle, Group } from '@shopify/react-native-skia';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { soundEffects } from '@/services/SoundEffectsService';

interface TravelTransitionSceneProps {
  playerName: string;
  fromCityName?: string;
  fromEmoji?: string;
  cityName: string;
  country: string;
  venueName: string;
  emoji: string;
  position: number;
  totalStops?: number;
  reduceMotion: boolean;
  onNext: () => void;
  onSkip: () => void;
}

const MUSIC_NOTES = ['♪', '♫', '♩', '♬', '♪', '♫'];
const STAR_COUNT = 28;

function Starfield({ width, height }: { width: number; height: number }) {
  const stars = useMemo(() => {
    // deterministic-ish layout based on index
    return Array.from({ length: STAR_COUNT }, (_, i) => {
      const x = ((i * 37) % 100) / 100 * width;
      const y = ((i * 53 + 13) % 100) / 100 * height;
      const r = 1 + (i % 3) * 0.7;
      const opacity = 0.25 + ((i % 5) * 0.12);
      return { x, y, r, opacity };
    });
  }, [width, height]);

  if (width <= 0 || height <= 0) return null;
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Group>
        {stars.map((s, i) => (
          <Circle key={i} cx={s.x} cy={s.y} r={s.r} color={`rgba(255,255,255,${s.opacity})`} />
        ))}
      </Group>
      {/* soft stage glows */}
      <Circle cx={width * 0.2} cy={height * 0.25} r={90} color="rgba(244,114,182,0.10)" />
      <Circle cx={width * 0.82} cy={height * 0.7} r={110} color="rgba(99,102,241,0.12)" />
      <Circle cx={width * 0.5} cy={height * 0.15} r={70} color="rgba(56,189,248,0.08)" />
    </Canvas>
  );
}

function EqualizerBars({ reduceMotion }: { reduceMotion: boolean }) {
  const bars = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  return (
    <View style={styles.eqRow} pointerEvents="none">
      {bars.map((i) => (
        <EqBar key={i} index={i} reduceMotion={reduceMotion} />
      ))}
    </View>
  );
}

function EqBar({ index, reduceMotion }: { index: number; reduceMotion: boolean }) {
  const h = useSharedValue(6);
  useEffect(() => {
    if (reduceMotion) {
      h.value = 8 + (index % 4) * 5;
      return;
    }
    const min = 4 + (index % 3) * 2;
    const max = 16 + ((index * 7) % 18);
    const dur = 260 + (index % 5) * 70;
    h.value = withDelay(
      index * 40,
      withRepeat(
        withSequence(
          withTiming(max, { duration: dur, easing: Easing.inOut(Easing.sin) }),
          withTiming(min, { duration: dur + 80, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      )
    );
  }, [h, index, reduceMotion]);

  const style = useAnimatedStyle(() => ({ height: h.value }));
  const colors = ['#F472B6', '#A78BFA', '#38BDF8', '#FDE68A'];
  const color = colors[index % colors.length];
  return <Animated.View style={[styles.eqBar, style, { backgroundColor: color, opacity: 0.75 }]} />;
}

function FloatingNote({ note, index, reduceMotion }: { note: string; index: number; reduceMotion: boolean }) {
  const y = useSharedValue(0);
  const x = useSharedValue(0);
  const opacity = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) {
      opacity.value = 0.25;
      return;
    }
    const delay = index * 350;
    opacity.value = withDelay(delay, withRepeat(withSequence(
      withTiming(0.55, { duration: 400 }),
      withTiming(0.55, { duration: 1600 }),
      withTiming(0, { duration: 500 })
    ), -1, false));
    y.value = withDelay(delay, withRepeat(withSequence(
      withTiming(0, { duration: 0 }),
      withTiming(-90 - (index % 3) * 25, { duration: 2500, easing: Easing.out(Easing.quad) })
    ), -1, false));
    x.value = withDelay(delay, withRepeat(withSequence(
      withTiming(-8 + (index % 2) * 16, { duration: 1250, easing: Easing.inOut(Easing.sin) }),
      withTiming(8 - (index % 2) * 16, { duration: 1250, easing: Easing.inOut(Easing.sin) })
    ), -1, true));
  }, [index, opacity, reduceMotion, x, y]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: y.value }, { translateX: x.value }],
  }));

  const lefts = ['10%', '25%', '72%', '85%', '58%', '40%'];
  const bottoms = [70, 55, 75, 60, 45, 85];
  return (
    <Animated.Text style={[styles.floatingNote, { left: lefts[index % lefts.length] as any, bottom: bottoms[index % bottoms.length] }, style]}>
      {note}
    </Animated.Text>
  );
}

export default function TravelTransitionScene({
  playerName,
  fromCityName,
  fromEmoji,
  cityName,
  country,
  venueName,
  emoji,
  position,
  totalStops = 21,
  reduceMotion,
  onNext,
  onSkip,
}: TravelTransitionSceneProps) {
  const { t } = useTranslation();
  const [layout, setLayout] = useState({ width: 0, height: 0 });
  const progress = useSharedValue(0);
  const bob = useSharedValue(0);
  const cloudDrift = useSharedValue(0);
  const pulse = useSharedValue(0);
  const entry = useSharedValue(0);

  useEffect(() => {
    void soundEffects.playWhoosh();
    try { void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); } catch {}
  }, []);

  useEffect(() => {
    entry.value = withTiming(1, { duration: 600, easing: Easing.out(Easing.cubic) });
    if (reduceMotion) {
      progress.value = 0.55;
      pulse.value = 1;
      return;
    }
    progress.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.cubic) }),
        withTiming(0, { duration: 2400, easing: Easing.inOut(Easing.cubic) }),
      ),
      -1,
      false,
    );
    bob.value = withRepeat(
      withSequence(
        withTiming(-6, { duration: 340, easing: Easing.inOut(Easing.sin) }),
        withTiming(6, { duration: 340, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      true,
    );
    cloudDrift.value = withRepeat(
      withTiming(1, { duration: 3200, easing: Easing.linear }),
      -1,
      false,
    );
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 900, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.3, { duration: 900, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
  }, [reduceMotion, progress, bob, cloudDrift, pulse, entry]);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== layout.width || height !== layout.height) setLayout({ width, height });
  };

  const planeStyle = useAnimatedStyle(() => {
    const travel = Math.max(0, layout.width - 170);
    const x = interpolate(progress.value, [0, 1], [0, travel]);
    const y = interpolate(progress.value, [0, 0.5, 1], [14, -18, 4]) + bob.value;
    const rotate = interpolate(progress.value, [0, 0.5, 1], [-8, -2, 4]);
    return {
      transform: [{ translateX: x }, { translateY: y }, { rotate: `${rotate}deg` }],
    };
  });

  const trailStyle = useAnimatedStyle(() => ({
    width: interpolate(progress.value, [0, 1], [16, Math.max(40, layout.width - 150)]),
    opacity: interpolate(progress.value, [0, 0.1, 1], [0.1, 0.9, 0.35]),
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: 0.25 + pulse.value * 0.35,
    transform: [{ scale: 0.9 + pulse.value * 0.15 }],
  }));

  const cloudA = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(cloudDrift.value, [0, 1], [0, -40]) }],
  }));
  const cloudB = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(cloudDrift.value, [0, 1], [0, 28]) }],
  }));

  const titleStyle = useAnimatedStyle(() => ({
    opacity: entry.value,
    transform: [{ translateY: interpolate(entry.value, [0, 1], [16, 0]) }],
  }));

  return (
    <View style={styles.container} onLayout={onLayout}>
      <LinearGradient
        colors={['#050816', '#141033', '#2B1658', '#3B1460']}
        locations={[0, 0.35, 0.7, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Starfield width={layout.width} height={layout.height || 420} />

      {/* floating music notes */}
      {MUSIC_NOTES.map((n, i) => (
        <FloatingNote key={`${n}-${i}`} note={n} index={i} reduceMotion={reduceMotion} />
      ))}

      <Animated.View style={[styles.cloud, { left: '6%', top: 26 }, cloudA]}>
        <Text style={[styles.cloudText, { fontSize: 22, opacity: 0.22 }]}>☁️</Text>
      </Animated.View>
      <Animated.View style={[styles.cloud, { left: '72%', top: 44 }, cloudB]}>
        <Text style={[styles.cloudText, { fontSize: 18, opacity: 0.16 }]}>☁️</Text>
      </Animated.View>

      <View style={styles.content}>
        <Animated.View style={[styles.headerBlock, titleStyle]}>
          <View style={styles.eyebrowPill}>
            <Text style={styles.eyebrowDot}>●</Text>
            <Text style={styles.eyebrow}>{t('tour.ui.onTheWay')}</Text>
          </View>
          <Text style={styles.title}>{t('tour.ui.travelingTo', { city: cityName })}</Text>
          <Text style={styles.subtitle}>{country}</Text>
        </Animated.View>

        <View style={styles.routeCard}>
          <LinearGradient
            colors={['rgba(244,114,182,0.10)', 'rgba(56,189,248,0.06)', 'rgba(167,139,250,0.10)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />

          {fromCityName && (
            <View style={styles.routeLabelRow}>
              <Text style={styles.routeLabelText} numberOfLines={1}>
                {fromEmoji ? `${fromEmoji} ` : ''}{fromCityName}
              </Text>
              <Text style={styles.routeArrow}>───── ✦ ─────</Text>
              <Text style={styles.routeLabelText} numberOfLines={1}>
                {emoji} {cityName}
              </Text>
            </View>
          )}

          <View style={styles.routeRow}>
            <View style={styles.routeOrigin}>
              <Text style={styles.routeOriginEmoji}>{fromEmoji ?? '📍'}</Text>
            </View>
            <View style={styles.routeTrack}>
              <View style={styles.routeDashed} />
              <Animated.View style={[styles.routeTrail, trailStyle]} />
              <Animated.View style={[styles.routeGlow, trailStyle, glowStyle]} />
              <Animated.View style={[styles.planeWrap, planeStyle]}>
                <Text style={styles.plane}>✈️</Text>
                <Text style={styles.planeTrail}>· · ·</Text>
              </Animated.View>
            </View>
            <View style={styles.routeDestOuter}>
              <Animated.View style={[styles.routeDestPulse, glowStyle]} />
              <View style={styles.routeDest}>
                <Text style={styles.routeDestEmoji}>{emoji}</Text>
              </View>
            </View>
          </View>

          <View style={styles.boardingPass}>
            <View style={styles.boardingLeft}>
              <Text style={styles.boardingLabel}>{t('tour.ui.tourPass')}</Text>
              <Text style={styles.boardingPlayer} numberOfLines={1}>{playerName}</Text>
            </View>
            <View style={styles.boardingMid}>
              <Text style={styles.boardingLabel}>{t('tour.ui.nowPlaying')}</Text>
              <Text style={styles.boardingVenue} numberOfLines={1}>{venueName}</Text>
            </View>
            <View style={styles.boardingRight}>
              <Text style={styles.boardingPos}>{position}/{totalStops}</Text>
              <Text style={styles.boardingStopLabel}>{t('tour.ui.stop')}</Text>
            </View>
          </View>
        </View>

        <View style={styles.arrivalHintRow}>
          <Text style={styles.arrivalHintIcon}>🎸</Text>
          <Text style={styles.arrivalHint}>{t('tour.ui.advanceReason')}</Text>
        </View>
        <Text style={styles.arrivalSubHint}>📍 {t('tour.ui.arrivingAtVenue', { venue: venueName })}</Text>

        <View style={styles.actions}>
          <TouchableOpacity style={styles.skipButton} onPress={onSkip} activeOpacity={0.8}>
            <Text style={styles.skipText}>{t('tour.ui.skip')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.nextButton} onPress={onNext} activeOpacity={0.85}>
            <LinearGradient
              colors={['#F472B6', '#EC4899', '#DB2777']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.nextButtonGradient}
            >
              <Text style={styles.nextText}>{t('tour.ui.landHere')} ✈️</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        <EqualizerBars reduceMotion={reduceMotion} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 460,
    borderRadius: 24,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  cloud: { position: 'absolute' },
  cloudText: { color: '#FFFFFF' },
  content: {
    paddingHorizontal: 22,
    paddingVertical: 26,
    alignItems: 'center',
  },
  headerBlock: { alignItems: 'center', marginBottom: 4 },
  eyebrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(244,114,182,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(244,114,182,0.28)',
    marginBottom: 12,
  },
  eyebrowDot: { color: '#34D399', fontSize: 8 },
  eyebrow: {
    color: '#F9A8D4',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.8,
    textTransform: 'uppercase',
  },
  title: {
    color: '#F8FAFC',
    fontSize: 30,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 6,
    letterSpacing: 0.2,
  },
  subtitle: {
    color: 'rgba(226, 232, 240, 0.78)',
    fontSize: 15,
    marginBottom: 22,
  },
  routeCard: {
    width: '100%',
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.22)',
    borderRadius: 22,
    padding: 18,
    marginBottom: 18,
    overflow: 'hidden',
  },
  routeLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 14,
    paddingHorizontal: 4,
  },
  routeLabelText: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
  routeArrow: {
    color: '#A78BFA',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
    minHeight: 64,
  },
  routeOrigin: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(129, 140, 248, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(129, 140, 248, 0.45)',
  },
  routeOriginEmoji: { fontSize: 20 },
  routeTrack: {
    flex: 1,
    height: 64,
    marginHorizontal: 10,
    justifyContent: 'center',
  },
  routeDashed: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: 2,
    borderColor: 'rgba(165, 180, 252, 0.30)',
    borderStyle: 'dashed',
  },
  routeTrail: {
    position: 'absolute',
    left: 0,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#F472B6',
  },
  routeGlow: {
    position: 'absolute',
    left: 0,
    height: 10,
    borderRadius: 6,
    backgroundColor: '#F472B6',
  },
  planeWrap: {
    position: 'absolute',
    left: 0,
    top: 2,
    alignItems: 'center',
  },
  plane: {
    fontSize: 34,
    textShadowColor: 'rgba(244,114,182,0.7)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  planeTrail: {
    color: 'rgba(251,207,232,0.7)',
    fontSize: 10,
    marginTop: -6,
    letterSpacing: 2,
  },
  routeDestOuter: {
    width: 50,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  routeDestPulse: {
    position: 'absolute',
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(244,114,182,0.25)',
  },
  routeDest: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(244, 114, 182, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(244, 114, 182, 0.5)',
  },
  routeDestEmoji: { fontSize: 24 },
  boardingPass: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.18)',
    paddingTop: 14,
  },
  boardingLeft: { flex: 1 },
  boardingMid: { flex: 1.2, alignItems: 'center' },
  boardingRight: { flex: 0.7, alignItems: 'flex-end' },
  boardingLabel: {
    color: '#A5B4FC',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  boardingPlayer: { color: '#F8FAFC', fontSize: 14, fontWeight: '700' },
  boardingPos: { color: '#FCD34D', fontSize: 18, fontWeight: '900', marginBottom: 2 },
  boardingStopLabel: { color: '#94A3B8', fontSize: 9, fontWeight: '700', letterSpacing: 1 },
  boardingVenue: { color: 'rgba(226,232,240,0.85)', fontSize: 11, textAlign: 'center' },
  arrivalHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
    paddingHorizontal: 8,
  },
  arrivalHintIcon: { fontSize: 14 },
  arrivalHint: {
    color: 'rgba(226, 232, 240, 0.9)',
    fontSize: 13,
    textAlign: 'center',
    flexShrink: 1,
    fontWeight: '600',
  },
  arrivalSubHint: {
    color: 'rgba(226, 232, 240, 0.7)',
    fontSize: 12,
    textAlign: 'center',
    marginTop: -8,
    marginBottom: 14,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  skipButton: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(15,23,42,0.35)',
  },
  skipText: {
    color: '#CBD5E1',
    fontSize: 14,
    fontWeight: '700',
  },
  nextButton: {
    flex: 1.5,
    borderRadius: 14,
    overflow: 'hidden',
  },
  nextButtonGradient: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  floatingNote: {
    position: 'absolute',
    color: 'rgba(253, 230, 138, 0.6)',
    fontSize: 20,
    fontWeight: '700',
  },
  eqRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    height: 28,
    marginTop: 16,
    alignSelf: 'center',
  },
  eqBar: {
    width: 4,
    borderRadius: 2,
    minHeight: 4,
  },
});
