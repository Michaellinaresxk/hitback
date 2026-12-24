import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';

interface VenueArrivalRevealProps {
  cityName: string;
  country: string;
  venueName: string;
  emoji: string;
  position: number;
  totalStops?: number;
  reduceMotion: boolean;
}

const SPARKLES = [
  { x: -90, y: -30, char: '♪', delay: 100 },
  { x: 95, y: -20, char: '✨', delay: 180 },
  { x: -110, y: 40, char: '♫', delay: 260 },
  { x: 110, y: 50, char: '✨', delay: 140 },
  { x: -40, y: -70, char: '★', delay: 220 },
  { x: 50, y: -78, char: '♪', delay: 300 },
];

function Sparkle({
  x,
  y,
  char,
  delay,
  reduceMotion,
}: {
  x: number;
  y: number;
  char: string;
  delay: number;
  reduceMotion: boolean;
}) {
  const p = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) {
      p.value = 1;
      return;
    }
    p.value = withDelay(delay, withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) }));
  }, [delay, p, reduceMotion]);

  const style = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0, 0.2, 1], [0, 1, 0]),
    transform: [
      { translateX: x * p.value },
      { translateY: y * p.value },
      { scale: interpolate(p.value, [0, 0.5, 1], [0.4, 1.1, 0.8]) },
    ],
  }));

  return (
    <Animated.Text style={[styles.sparkle, style]}>{char}</Animated.Text>
  );
}

export default function VenueArrivalReveal({
  cityName,
  country,
  venueName,
  emoji,
  position,
  totalStops = 21,
  reduceMotion,
}: VenueArrivalRevealProps) {
  const { t } = useTranslation();
  const emojiScale = useSharedValue(0.4);
  const cardOpacity = useSharedValue(0);
  const stampScale = useSharedValue(0.7);

  useEffect(() => {
    if (reduceMotion) {
      emojiScale.value = 1;
      cardOpacity.value = 1;
      stampScale.value = 1;
      return;
    }
    emojiScale.value = withSpring(1, { damping: 10, stiffness: 140 });
    cardOpacity.value = withDelay(120, withTiming(1, { duration: 350 }));
    stampScale.value = withDelay(
      220,
      withSequence(
        withTiming(1.06, { duration: 180, easing: Easing.out(Easing.cubic) }),
        withSpring(1, { damping: 12, stiffness: 180 }),
      ),
    );
  }, [emojiScale, cardOpacity, stampScale, reduceMotion]);

  const emojiStyle = useAnimatedStyle(() => ({
    transform: [{ scale: emojiScale.value }],
  }));
  const cardStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [{ translateY: interpolate(cardOpacity.value, [0, 1], [16, 0]) }],
  }));
  const stampStyle = useAnimatedStyle(() => ({
    transform: [{ scale: stampScale.value }, { rotate: `${interpolate(stampScale.value, [0.7, 1], [-3, 0])}deg` }],
  }));

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#1E1B4B', '#4C1D95', '#9D174D']}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.glow} />

      <View style={styles.center}>
        <View style={styles.sparkleField}>
          {SPARKLES.map((s, i) => (
            <Sparkle key={i} {...s} reduceMotion={reduceMotion} />
          ))}
          <Animated.Text style={[styles.emoji, emojiStyle]}>{emoji}</Animated.Text>
        </View>

        <Animated.View style={[styles.info, cardStyle]}>
          <Text style={styles.landed}>{t('tour.ui.landingTitle', { city: cityName })}</Text>
          <Text style={styles.country}>{country}</Text>
          <Text style={styles.position}>{position}/{totalStops}</Text>
        </Animated.View>

        <Animated.View style={[styles.stamp, stampStyle]}>
          <Text style={styles.stampLabel}>{t('tour.ui.landingVenue', { venue: venueName })}</Text>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 360,
    borderRadius: 24,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  glow: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(244, 114, 182, 0.18)',
    top: 40,
  },
  center: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 28,
  },
  sparkleField: {
    width: 180,
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  sparkle: {
    position: 'absolute',
    fontSize: 22,
    color: '#FDE68A',
  },
  emoji: {
    fontSize: 84,
    textAlign: 'center',
  },
  info: {
    alignItems: 'center',
    marginBottom: 18,
  },
  landed: {
    color: '#F8FAFC',
    fontSize: 30,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 6,
  },
  country: {
    color: '#FBCFE8',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 6,
  },
  position: {
    color: 'rgba(226,232,240,0.7)',
    fontSize: 13,
    fontWeight: '700',
  },
  stamp: {
    borderWidth: 2,
    borderColor: '#FDE68A',
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 12,
    transform: [{ rotate: '-2deg' }],
  },
  stampLabel: {
    color: '#FDE68A',
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 0.5,
  },
});
