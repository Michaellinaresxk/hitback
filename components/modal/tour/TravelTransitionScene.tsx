import React, { useEffect, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { Glass, GlassButton } from '@/components/ui/Glass';
import { gradients, theme } from '@/constants/theme';
import { soundEffects } from '@/services/SoundEffectsService';

interface TravelTransitionSceneProps {
  playerName: string;
  fromCityName?: string;
  cityName: string;
  country: string;
  venueName: string;
  position: number;
  reduceMotion: boolean;
  onNext: () => void;
}

const FLIGHT_MS = 3600;
const SKY_HEIGHT = 150;
const PLANE = 46;
const MARGIN = 26;
const GROUND = 118;
const RISE = 84;
const ROUTE_STEPS = 32;
const PLANE_PATH =
  'M44 0c0-5-9-8-19-8H10L-9-37h-10l9 29h-20l-9-12h-8l5 20-5 20h8l9-12h20l-9 29h10L10 8h15c10 0 19-3 19-8z';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Arco del vuelo: `p` va de 0 (origen) a 1 (destino). */
const arcX = (p: number, width: number) => {
  'worklet';
  return MARGIN + p * (width - MARGIN * 2);
};
const arcY = (p: number) => {
  'worklet';
  return GROUND - 4 * RISE * p * (1 - p);
};
const arcPath = (until: number, width: number) => {
  'worklet';
  let d = `M${arcX(0, width)} ${arcY(0)}`;
  for (let i = 1; i <= ROUTE_STEPS; i++) {
    const p = (until * i) / ROUTE_STEPS;
    d += ` L${arcX(p, width)} ${arcY(p)}`;
  }
  return d;
};

export default function TravelTransitionScene({
  playerName,
  fromCityName,
  cityName,
  country,
  venueName,
  position,
  reduceMotion,
  onNext,
}: TravelTransitionSceneProps) {
  const { t } = useTranslation();
  const [width, setWidth] = useState(0);
  const progress = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    void soundEffects.playWhoosh();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (!reduceMotion) {
      progress.value = withTiming(1, { duration: FLIGHT_MS, easing: Easing.inOut(Easing.quad) });
    }
  }, [progress, reduceMotion]);

  const flownProps = useAnimatedProps(() => ({ d: arcPath(progress.value, width) }));
  const planeStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: arcX(progress.value, width) - PLANE / 2 },
      { translateY: arcY(progress.value) - PLANE / 2 },
      { rotate: `${interpolate(progress.value, [0, 1], [-34, 34])}deg` },
    ],
  }));
  const cloudStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(progress.value, [0, 1], [24, -36]) }],
  }));

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  return (
    <Glass solid style={styles.card}>
      <View>
        <Text style={styles.mist}>{t('tour.ui.playerArrival', { player: playerName })}</Text>
        <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>{cityName}</Text>
        <Text style={styles.mist}>{country}</Text>
      </View>

      <View
        style={styles.sky}
        onLayout={onLayout}
        accessibilityElementsHidden
        importantForAccessibility='no-hide-descendants'
      >
        <Animated.View style={[styles.cloud, { left: '18%', top: 12 }, cloudStyle]} />
        <Animated.View style={[styles.cloud, styles.cloudSmall, { left: '64%', top: 78 }, cloudStyle]} />
        {width > 0 && (
          <>
            <Svg width={width} height={SKY_HEIGHT} style={StyleSheet.absoluteFill}>
              <Path d={arcPath(1, width)} fill='none' stroke={theme.mist} strokeOpacity={0.45} strokeWidth={2} strokeDasharray='2 8' strokeLinecap='round' />
              <AnimatedPath animatedProps={flownProps} fill='none' stroke={theme.lamp} strokeWidth={3} strokeLinecap='round' />
              <Circle cx={arcX(0, width)} cy={GROUND} r={5} fill={theme.mist} />
              <Circle cx={arcX(1, width)} cy={GROUND} r={7} fill={theme.lamp} />
            </Svg>
            <Animated.View style={[styles.plane, planeStyle]}>
              <Svg width={PLANE} height={PLANE} viewBox='-50 -50 100 100'>
                <Path d={PLANE_PATH} fill={theme.ink} />
              </Svg>
            </Animated.View>
          </>
        )}
      </View>
      <View style={styles.ends}>
        <Text style={styles.mist}>{fromCityName ?? t('tour.ui.tourStart')}</Text>
        <Text style={styles.place}>{cityName}</Text>
      </View>

      <View style={styles.pass}>
        <LinearGradient colors={gradients.lamp} style={StyleSheet.absoluteFill} />
        <View style={styles.passMain}>
          <Text style={styles.passLabel}>{t('tour.ui.tourPass')}</Text>
          <Text style={styles.passText} numberOfLines={1}>{playerName}</Text>
          <Text style={styles.passLabel}>{t('tour.ui.nowPlaying')}</Text>
          <Text style={styles.passText} numberOfLines={1}>{venueName}</Text>
        </View>
        <View style={styles.passStub}>
          <Text style={styles.passNumber}>{position}</Text>
          <Text style={styles.passLabel}>{t('tour.ui.ofStops')}</Text>
        </View>
        <View style={[styles.hole, styles.holeTop]} />
        <View style={[styles.hole, styles.holeBottom]} />
      </View>

      <GlassButton primary label={t('tour.ui.landHere')} onPress={onNext} />
    </Glass>
  );
}

const STUB = 104;
const HOLE = 20;

const styles = StyleSheet.create({
  card: { width: '100%', maxWidth: 440, alignSelf: 'center', padding: 22, gap: 14 },
  title: { color: theme.ink, fontSize: 40, fontWeight: '800', textAlign: 'center' },
  mist: { color: theme.mist, fontSize: 15, lineHeight: 22, textAlign: 'center' },
  sky: { height: SKY_HEIGHT },
  cloud: { position: 'absolute', width: 74, height: 20, borderRadius: 12, backgroundColor: theme.glassStrong },
  cloudSmall: { width: 48, height: 14 },
  plane: { position: 'absolute', left: 0, top: 0 },
  ends: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -10 },
  place: { color: theme.ink, fontSize: 15, fontWeight: '700' },
  pass: { flexDirection: 'row', borderRadius: 16, overflow: 'hidden' },
  passMain: { flex: 1, paddingVertical: 14, paddingHorizontal: 18 },
  passStub: {
    width: STUB,
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(42,30,16,0.4)',
  },
  passLabel: { color: theme.onLamp, opacity: 0.75, fontSize: 13, fontWeight: '600', textAlign: 'center' },
  passText: { color: theme.onLamp, fontSize: 18, fontWeight: '800', textAlign: 'center', marginBottom: 2 },
  passNumber: { color: theme.onLamp, fontSize: 34, fontWeight: '800' },
  hole: { position: 'absolute', right: STUB - HOLE / 2, width: HOLE, height: HOLE, borderRadius: HOLE / 2, backgroundColor: theme.panel },
  holeTop: { top: -HOLE / 2 },
  holeBottom: { bottom: -HOLE / 2 },
});
