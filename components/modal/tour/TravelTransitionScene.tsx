import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { Glass, GlassButton } from '@/components/ui/Glass';
import Vinyl from '@/components/ui/Vinyl';
import { theme } from '@/constants/theme';
import { soundEffects } from '@/services/SoundEffectsService';

interface TravelTransitionSceneProps {
  playerName: string;
  fromCityName?: string;
  cityName: string;
  country: string;
  position: number;
  reduceMotion: boolean;
  onNext: () => void;
}

export default function TravelTransitionScene({
  playerName,
  fromCityName,
  cityName,
  country,
  position,
  reduceMotion,
  onNext,
}: TravelTransitionSceneProps) {
  const { t } = useTranslation();
  const progress = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    void soundEffects.playWhoosh();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (!reduceMotion) {
      progress.value = withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.cubic) });
    }
  }, [progress, reduceMotion]);

  const routeStyle = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  return (
    <Glass solid style={styles.card}>
      <Vinyl size={190} playing />
      <Text style={styles.mist}>{t('tour.ui.playerArrival', { player: playerName })}</Text>
      <Text style={styles.title}>{cityName}</Text>
      <Text style={styles.mist}>{country}</Text>
      <View style={styles.track}>
        <Animated.View style={[styles.route, routeStyle]} />
      </View>
      <View style={styles.ends}>
        <Text style={styles.mist}>{fromCityName ? t('tour.ui.from', { city: fromCityName }) : ''}</Text>
        <Text style={styles.mist}>{t('tour.ui.stopOf', { pos: position })}</Text>
      </View>
      <GlassButton primary label={t('tour.ui.landHere')} onPress={onNext} style={styles.button} />
    </Glass>
  );
}

const styles = StyleSheet.create({
  card: { width: '100%', maxWidth: 440, alignSelf: 'center', alignItems: 'center', padding: 24, gap: 6 },
  title: { color: theme.ink, fontSize: 32, fontWeight: '700', textAlign: 'center' },
  mist: { color: theme.mist, fontSize: 15, lineHeight: 22, textAlign: 'center' },
  track: {
    alignSelf: 'stretch',
    height: 6,
    marginTop: 14,
    borderRadius: 3,
    backgroundColor: theme.well,
    overflow: 'hidden',
  },
  route: { height: '100%', borderRadius: 3, backgroundColor: theme.lamp },
  ends: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between' },
  button: { alignSelf: 'stretch', marginTop: 14 },
});
