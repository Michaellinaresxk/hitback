import { IconSymbol } from '@/components/ui/IconSymbol';
import { gameSessionService } from '@/services/GameSessionService';
import { useGameStore } from '@/store/gameStore';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import type { GameSession } from '@/services/GameSessionService';

const HERO_IMAGE =
  'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=1400&q=80&auto=format&fit=crop';
const CROWD_IMAGE =
  'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=900&q=70&auto=format&fit=crop';

export default function HomeScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const [savedSession, setSavedSession] = useState<GameSession | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [resumeError, setResumeError] = useState(false);
  const pulse = useSharedValue(1);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.03, { duration: 900, easing: Easing.inOut(Easing.sin) }),
        withTiming(1, { duration: 900, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
  }, [pulse]);

  const ctaPulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  const findSavedSession = async () => {
    setCheckingSession(true);
    setResumeError(false);
    try {
      const result = await gameSessionService.restoreCurrentSession();
      setSavedSession(result.success ? result.session ?? null : null);
      setResumeError(Boolean(result.error));
    } catch (error) {
      console.error('Unable to check for a saved World Tour:', error);
      setResumeError(true);
    } finally {
      setCheckingSession(false);
    }
  };

  useEffect(() => {
    void findSavedSession();
  }, []);

  const handleResumeTour = async () => {
    try {
      const result = savedSession
        ? { success: true, session: savedSession }
        : await gameSessionService.restoreCurrentSession();
      if (!result.success || !result.session) {
        setResumeError(Boolean(result.error));
        if (result.error) Alert.alert(t('common.error'), t('home.resume_error'));
        else Alert.alert(t('common.error'), t('home.resume_unavailable'));
        return;
      }

      let session = result.session;
      if (session.status === 'created') {
        const started = await gameSessionService.startGame(session.id);
        if (!started.success) {
          throw new Error('Unable to start the saved session');
        }
        session = started.session;
      }

      await useGameStore.getState().restoreGame(session);
      router.push('/game');
    } catch (error) {
      console.error('Unable to resume the saved World Tour:', error);
      Alert.alert(t('common.error'), t('home.resume_error'));
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle='light-content' />
      <ScrollView bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* HERO */}
        <View style={styles.hero}>
          <Image source={{ uri: HERO_IMAGE }} style={StyleSheet.absoluteFill} contentFit="cover" transition={500} />
          <LinearGradient
            colors={['rgba(5,8,22,0.25)', 'rgba(15,23,42,0.35)', 'rgba(15,23,42,0.98)']}
            locations={[0, 0.45, 1]}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={['rgba(244,114,182,0.25)', 'transparent', 'rgba(59,130,246,0.18)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />

          {/* decorative floating music icons */}
          <Text style={[styles.floatIcon, { top: 70, left: 24, fontSize: 26, opacity: 0.35 }]}>🎸</Text>
          <Text style={[styles.floatIcon, { top: 110, right: 28, fontSize: 22, opacity: 0.3 }]}>🎧</Text>
          <Text style={[styles.floatIcon, { top: 200, right: 50, fontSize: 18, opacity: 0.22 }]}>♪</Text>
          <Text style={[styles.floatIcon, { top: 170, left: 40, fontSize: 16, opacity: 0.2 }]}>♫</Text>

          <View style={styles.heroContent}>
            <View style={styles.tourBadge}>
              <View style={styles.tourBadgeDot} />
              <Text style={styles.tourBadgeText}>WORLD TOUR</Text>
            </View>

            <Text style={styles.appTitle}>HITBACK</Text>
            <Text style={styles.appSubtitle}>{t('home.subtitle')}</Text>
            <Text style={styles.description}>{t('home.description')}</Text>

            <View style={styles.routeLine}>
              <View style={styles.routeDot} />
              <View style={styles.routeDash} />
              <Text style={styles.routePlane}>✈️</Text>
              <View style={styles.routeDash} />
              <View style={[styles.routeDot, styles.routeDotEnd]} />
            </View>

            <View style={styles.goalRow}>
              <View style={styles.goalChip}><Text style={styles.goalChipText}>🎯 {t('home.goal.fans')}</Text></View>
              <View style={styles.goalChip}><Text style={styles.goalChipText}>🗺️ {t('home.goal.stops')}</Text></View>
              <View style={styles.goalChip}><Text style={styles.goalChipText}>🔥 {t('home.goal.hype')}</Text></View>
            </View>
          </View>
        </View>

        {/* ACTIONS */}
        <View style={styles.mainContent}>
          {checkingSession ? (
            <ActivityIndicator color='#38BDF8' style={styles.resumeLoading} />
          ) : savedSession ? (
            <TouchableOpacity style={styles.resumeButton} onPress={handleResumeTour} activeOpacity={0.9}>
              <LinearGradient colors={['rgba(56,189,248,0.22)', 'rgba(59,130,246,0.18)']} style={styles.resumeInner}>
                <View style={styles.resumeIconWrap}>
                  <IconSymbol name='arrow.clockwise' size={24} color='#7DD3FC' />
                </View>
                <View style={styles.buttonText}>
                  <Text style={styles.resumeTitle}>{t('home.resume_tour.title')}</Text>
                  <Text style={styles.resumeSubtitle}>{t('home.resume_tour.subtitle')}</Text>
                </View>
                <IconSymbol name='chevron.right' size={20} color='rgba(255,255,255,0.6)' />
              </LinearGradient>
            </TouchableOpacity>
          ) : resumeError ? (
            <TouchableOpacity style={styles.retryResumeButton} onPress={findSavedSession} activeOpacity={0.8}>
              <Text style={styles.retryResumeText}>{t('home.resume_error')}</Text>
            </TouchableOpacity>
          ) : null}

          <Animated.View style={ctaPulseStyle}>
            <TouchableOpacity style={styles.newGameButton} onPress={() => router.push('/setup-game')} activeOpacity={0.9}>
              <LinearGradient
                colors={['#F472B6', '#EC4899', '#DB2777']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.newGameGradient}
              >
                <View style={styles.ctaIconWrap}>
                  <Text style={styles.ctaIcon}>🎤</Text>
                </View>
                <View style={styles.buttonText}>
                  <Text style={styles.buttonTitle}>{t('home.new_game.title')}</Text>
                  <Text style={styles.buttonSubtitle}>{t('home.new_game.subtitle')}</Text>
                </View>
                <View style={styles.ctaArrow}>
                  <IconSymbol name='chevron.right' size={22} color='#FFFFFF' />
                </View>
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>

          <Text style={styles.sectionLabel}>{t('home.how_works.title')}</Text>

          {/* How it works - tour stops */}
          <View style={styles.stepsCard}>
            <View style={styles.stepRow}>
              <View style={[styles.stepIconWrap, { backgroundColor: 'rgba(244,114,182,0.16)' }]}>
                <Text style={styles.stepEmoji}>🎸</Text>
              </View>
              <View style={styles.stepTextWrap}>
                <Text style={styles.stepTitle}>01</Text>
                <Text style={styles.instructionText}>{t('home.how_works.step1')}</Text>
              </View>
            </View>
            <View style={styles.stepConnector} />
            <View style={styles.stepRow}>
              <View style={[styles.stepIconWrap, { backgroundColor: 'rgba(251,191,36,0.16)' }]}>
                <Text style={styles.stepEmoji}>🎵</Text>
              </View>
              <View style={styles.stepTextWrap}>
                <Text style={styles.stepTitle}>02</Text>
                <Text style={styles.instructionText}>{t('home.how_works.step2')}</Text>
              </View>
            </View>
            <View style={styles.stepConnector} />
            <View style={styles.stepRow}>
              <View style={[styles.stepIconWrap, { backgroundColor: 'rgba(56,189,248,0.16)' }]}>
                <Text style={styles.stepEmoji}>🌍</Text>
              </View>
              <View style={styles.stepTextWrap}>
                <Text style={styles.stepTitle}>03</Text>
                <Text style={styles.instructionText}>{t('home.how_works.step3')}</Text>
              </View>
            </View>
          </View>

          {/* Secondary actions */}
          <View style={styles.secondaryActions}>
            <TouchableOpacity style={styles.secondaryButton} onPress={() => router.push('/help')} activeOpacity={0.8}>
              <LinearGradient colors={['rgba(245,158,11,0.14)', 'rgba(15,23,42,0.0)']} style={styles.secondaryInner}>
                <Text style={styles.secondaryEmoji}>📖</Text>
                <Text style={styles.secondaryButtonText}>{t('home.rules')}</Text>
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity style={styles.secondaryButton} onPress={() => router.push('/settings')} activeOpacity={0.8}>
              <LinearGradient colors={['rgba(139,92,246,0.14)', 'rgba(15,23,42,0.0)']} style={styles.secondaryInner}>
                <Text style={styles.secondaryEmoji}>⚙️</Text>
                <Text style={styles.secondaryButtonText}>{t('home.settings')}</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>

          {/* Bottom vibe card */}
          <View style={styles.vibeCard}>
            <Image source={{ uri: CROWD_IMAGE }} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} />
            <LinearGradient colors={['rgba(15,23,42,0.35)', 'rgba(15,23,42,0.82)']} style={StyleSheet.absoluteFill} />
            <View style={styles.vibeContent}>
              <Text style={styles.vibeEyebrow}>{t('home.vibe.eyebrow')}</Text>
              <Text style={styles.vibeTitle}>{t('home.vibe.title')}</Text>
              <Text style={styles.vibeText}>{t('home.vibe.text')}</Text>
            </View>
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>{t('home.footer')}</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B1120',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  hero: {
    minHeight: 430,
    justifyContent: 'flex-end',
    paddingTop: 70,
    paddingBottom: 28,
    paddingHorizontal: 24,
  },
  floatIcon: {
    position: 'absolute',
    zIndex: 2,
  },
  heroContent: {
    alignItems: 'center',
  },
  tourBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(15,23,42,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(244,114,182,0.4)',
    marginBottom: 14,
  },
  tourBadgeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#34D399',
  },
  tourBadgeText: {
    color: '#FBCFE8',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.8,
  },
  appTitle: {
    fontSize: 54,
    fontWeight: '900',
    color: '#F8FAFC',
    textAlign: 'center',
    letterSpacing: 1,
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 6 },
    textShadowRadius: 18,
  },
  appSubtitle: {
    fontSize: 16,
    color: '#F9A8D4',
    fontWeight: '700',
    marginTop: 4,
    marginBottom: 10,
    letterSpacing: 0.5,
  },
  description: {
    fontSize: 15,
    color: '#E2E8F0',
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 320,
  },
  routeLine: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18,
    marginBottom: 6,
    gap: 8,
  },
  routeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#A78BFA',
  },
  routeDotEnd: {
    backgroundColor: '#F472B6',
  },
  routeDash: {
    width: 44,
    height: 2,
    backgroundColor: 'rgba(167,139,250,0.5)',
    borderRadius: 1,
  },
  routePlane: {
    fontSize: 16,
  },
  goalRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 14,
  },
  goalChip: {
    backgroundColor: 'rgba(15,23,42,0.6)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
  },
  goalChipText: {
    color: '#F8FAFC',
    fontSize: 11,
    fontWeight: '700',
  },
  mainContent: {
    paddingHorizontal: 20,
    paddingTop: 18,
  },
  resumeLoading: {
    marginBottom: 16,
  },
  resumeButton: {
    borderRadius: 18,
    overflow: 'hidden',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(56,189,248,0.28)',
  },
  resumeInner: {
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  resumeIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(56,189,248,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    flex: 1,
    marginLeft: 14,
  },
  resumeTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#F0F9FF',
    marginBottom: 2,
  },
  resumeSubtitle: {
    fontSize: 13,
    color: '#93C5FD',
  },
  retryResumeButton: {
    alignSelf: 'center',
    marginBottom: 16,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  retryResumeText: {
    color: '#93C5FD',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    textDecorationLine: 'underline',
  },
  newGameButton: {
    borderRadius: 22,
    overflow: 'hidden',
    marginBottom: 24,
    shadowColor: '#EC4899',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 18,
    elevation: 10,
  },
  newGameGradient: {
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
  },
  ctaIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaIcon: { fontSize: 26 },
  buttonTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  buttonSubtitle: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.86)',
    fontWeight: '600',
  },
  ctaArrow: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionLabel: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  stepsCard: {
    backgroundColor: 'rgba(30,41,59,0.65)',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.14)',
    marginBottom: 20,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepEmoji: { fontSize: 22 },
  stepTextWrap: {
    marginLeft: 14,
    flex: 1,
  },
  stepTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#A78BFA',
    letterSpacing: 1,
    marginBottom: 2,
  },
  instructionText: {
    fontSize: 15,
    color: '#E2E8F0',
    fontWeight: '600',
  },
  stepConnector: {
    width: 2,
    height: 18,
    backgroundColor: 'rgba(167,139,250,0.25)',
    marginLeft: 22,
    marginVertical: 4,
    borderRadius: 1,
  },
  secondaryActions: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  secondaryButton: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.14)',
    backgroundColor: 'rgba(30,41,59,0.55)',
  },
  secondaryInner: {
    paddingVertical: 16,
    paddingHorizontal: 14,
    alignItems: 'center',
    gap: 8,
  },
  secondaryEmoji: { fontSize: 22 },
  secondaryButtonText: {
    fontSize: 14,
    color: '#CBD5E1',
    fontWeight: '700',
  },
  vibeCard: {
    height: 170,
    borderRadius: 22,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    borderWidth: 1,
    borderColor: 'rgba(244,114,182,0.2)',
  },
  vibeContent: {
    padding: 18,
  },
  vibeEyebrow: {
    color: '#F9A8D4',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 6,
  },
  vibeTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
    marginBottom: 4,
  },
  vibeText: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '600',
  },
  footer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  footerText: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
  },
});
