import React, { useEffect } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';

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

const CLOUDS = [
  { left: '8%', top: 18, size: 22, opacity: 0.25 },
  { left: '65%', top: 34, size: 18, opacity: 0.18 },
  { left: '35%', top: 68, size: 26, opacity: 0.16 },
  { left: '78%', top: 78, size: 16, opacity: 0.2 },
];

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
  const progress = useSharedValue(0);
  const bob = useSharedValue(0);
  const cloudDrift = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      progress.value = 0.5;
      return;
    }
    progress.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.cubic) }),
        withTiming(0, { duration: 2200, easing: Easing.inOut(Easing.cubic) }),
      ),
      -1,
      false,
    );
    bob.value = withRepeat(
      withSequence(
        withTiming(-5, { duration: 320, easing: Easing.inOut(Easing.sin) }),
        withTiming(5, { duration: 320, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      true,
    );
    cloudDrift.value = withRepeat(
      withTiming(1, { duration: 2600, easing: Easing.linear }),
      -1,
      false,
    );
  }, [reduceMotion, progress, bob, cloudDrift]);

  const planeStyle = useAnimatedStyle(() => {
    const x = interpolate(progress.value, [0, 1], [0, 210]);
    const y = interpolate(progress.value, [0, 0.5, 1], [10, -8, 2]) + bob.value;
    const rotate = interpolate(progress.value, [0, 0.5, 1], [-6, -2, 2]);
    return {
      transform: [{ translateX: x }, { translateY: y }, { rotate: `${rotate}deg` }],
    };
  });

  const trailStyle = useAnimatedStyle(() => ({
    width: interpolate(progress.value, [0, 1], [10, 220]),
    opacity: interpolate(progress.value, [0, 0.1, 1], [0, 0.6, 0.25]),
  }));

  const cloudStyle0 = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(cloudDrift.value, [0, 1], [0, -30]) }],
  }));
  const cloudStyle1 = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(cloudDrift.value, [0, 1], [0, 20]) }],
  }));

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#0B1026', '#1E1B4B', '#312E81']}
        style={StyleSheet.absoluteFill}
      />

      <Animated.View style={[styles.cloud, { left: CLOUDS[0].left as any, top: CLOUDS[0].top }, cloudStyle0]}>
        <Text style={[styles.cloudText, { fontSize: CLOUDS[0].size, opacity: CLOUDS[0].opacity }]}>☁️</Text>
      </Animated.View>
      <Animated.View style={[styles.cloud, { left: CLOUDS[1].left as any, top: CLOUDS[1].top }, cloudStyle1]}>
        <Text style={[styles.cloudText, { fontSize: CLOUDS[1].size, opacity: CLOUDS[1].opacity }]}>☁️</Text>
      </Animated.View>
      <Animated.View style={[styles.cloud, { left: CLOUDS[2].left as any, top: CLOUDS[2].top }, cloudStyle0]}>
        <Text style={[styles.cloudText, { fontSize: CLOUDS[2].size, opacity: CLOUDS[2].opacity }]}>☁️</Text>
      </Animated.View>
      <Animated.View style={[styles.cloud, { left: CLOUDS[3].left as any, top: CLOUDS[3].top }, cloudStyle1]}>
        <Text style={[styles.cloudText, { fontSize: CLOUDS[3].size, opacity: CLOUDS[3].opacity }]}>✨</Text>
      </Animated.View>

      <View style={styles.content}>
        <Text style={styles.eyebrow}>{t('tour.ui.onTheWay')}</Text>
        <Text style={styles.title}>{t('tour.ui.travelingTo', { city: cityName })}</Text>
        <Text style={styles.subtitle}>{country}</Text>

        {fromCityName && (
          <View style={styles.routeLabelRow}>
            <Text style={styles.routeLabelText} numberOfLines={1}>
              {fromEmoji ? `${fromEmoji} ` : ''}{fromCityName}
            </Text>
            <Text style={styles.routeArrow}>→</Text>
            <Text style={styles.routeLabelText} numberOfLines={1}>
              {emoji} {cityName}
            </Text>
          </View>
        )}

        <View style={styles.routeCard}>
          <View style={styles.routeRow}>
            <View style={styles.routeOrigin}>
              <Text style={styles.routeOriginEmoji}>{fromEmoji ?? '📍'}</Text>
            </View>
            <View style={styles.routeTrack}>
              <Animated.View style={[styles.routeTrail, trailStyle]} />
              <View style={styles.routeDashed} />
              <Animated.View style={[styles.planeWrap, planeStyle]}>
                <Text style={styles.plane}>✈️</Text>
              </Animated.View>
            </View>
            <View style={styles.routeDest}>
              <Text style={styles.routeDestEmoji}>{emoji}</Text>
            </View>
          </View>

          <View style={styles.boardingPass}>
            <View style={styles.boardingLeft}>
              <Text style={styles.boardingLabel}>{t('tour.ui.tourPass')}</Text>
              <Text style={styles.boardingPlayer} numberOfLines={1}>{playerName}</Text>
            </View>
            <View style={styles.boardingRight}>
              <Text style={styles.boardingPos}>{position}/{totalStops}</Text>
              <Text style={styles.boardingVenue} numberOfLines={1}>{venueName}</Text>
            </View>
          </View>
        </View>

        <Text style={styles.arrivalHint}>{t('tour.ui.arrivingAtVenue', { venue: venueName })}</Text>

        <View style={styles.actions}>
          <TouchableOpacity style={styles.skipButton} onPress={onSkip} activeOpacity={0.8}>
            <Text style={styles.skipText}>{t('tour.ui.skip')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.nextButton} onPress={onNext} activeOpacity={0.85}>
            <Text style={styles.nextText}>{t('tour.ui.landHere')} ✈️</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 420,
    borderRadius: 24,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  cloud: { position: 'absolute' },
  cloudText: { color: '#FFFFFF' },
  content: {
    paddingHorizontal: 24,
    paddingVertical: 28,
    alignItems: 'center',
  },
  eyebrow: {
    color: '#A5B4FC',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  title: {
    color: '#F8FAFC',
    fontSize: 30,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 6,
  },
  subtitle: {
    color: 'rgba(226, 232, 240, 0.8)',
    fontSize: 15,
    marginBottom: 28,
  },
  routeCard: {
    width: '100%',
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
    borderRadius: 20,
    padding: 18,
    marginBottom: 20,
  },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
    minHeight: 56,
  },
  routeLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 14,
    paddingHorizontal: 8,
  },
  routeLabelText: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
  routeArrow: {
    color: '#F472B6',
    fontSize: 14,
    fontWeight: '800',
  },
  routeOrigin: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(129, 140, 248, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(129, 140, 248, 0.4)',
  },
  routeOriginEmoji: { fontSize: 18 },
  routeTrack: {
    flex: 1,
    height: 56,
    marginHorizontal: 10,
    justifyContent: 'center',
  },
  routeDashed: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: 2,
    borderColor: 'rgba(165, 180, 252, 0.35)',
    borderStyle: 'dashed',
  },
  routeTrail: {
    position: 'absolute',
    left: 0,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#F472B6',
  },
  planeWrap: {
    position: 'absolute',
    left: 0,
    top: 6,
  },
  plane: {
    fontSize: 30,
  },
  routeDest: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(244, 114, 182, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(244, 114, 182, 0.35)',
  },
  routeDestEmoji: { fontSize: 24 },
  boardingPass: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.18)',
    paddingTop: 14,
  },
  boardingLeft: { flex: 1 },
  boardingRight: { flex: 1, alignItems: 'flex-end' },
  boardingLabel: {
    color: '#A5B4FC',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  boardingPlayer: { color: '#F8FAFC', fontSize: 15, fontWeight: '700' },
  boardingPos: { color: '#FCD34D', fontSize: 16, fontWeight: '800', marginBottom: 2 },
  boardingVenue: { color: 'rgba(226,232,240,0.75)', fontSize: 12 },
  arrivalHint: {
    color: 'rgba(226, 232, 240, 0.72)',
    fontSize: 13,
    marginBottom: 18,
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  skipButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.35)',
    alignItems: 'center',
  },
  skipText: {
    color: '#CBD5E1',
    fontSize: 14,
    fontWeight: '600',
  },
  nextButton: {
    flex: 1.4,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: '#F472B6',
    alignItems: 'center',
  },
  nextText: {
    color: '#1F1147',
    fontSize: 15,
    fontWeight: '800',
  },
});
