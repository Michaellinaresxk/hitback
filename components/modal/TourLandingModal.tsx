import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInUp,
  ZoomIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { BoardTile, MechanicTrigger, TileType } from '@/types/worldTour.types';
import { useGameStore } from '@/store/gameStore';
import { isBackstagePosition } from '@/utils/worldtourUtils';
import { TILE_MECHANICS } from '@/constants/worldTour';
import { getCityImage } from '@/constants/cityImages';
import { soundEffects } from '@/services/SoundEffectsService';
import TravelTransitionScene from '@/components/modal/tour/TravelTransitionScene';

export interface TourLandingEvent {
  tile: BoardTile;
  playerId: string;
  playerName: string;
  isActTransition: boolean;
  fromCityId?: string;
  fromEmoji?: string;
  newActId?: string;
}

interface TourLandingModalProps {
  visible: boolean;
  event: TourLandingEvent | null;
  /** Oculta la mecánica de la casilla (p. ej. DUEL con menos de 3 jugadores). */
  hideMechanic?: boolean;
  onContinue: (mechanicTrigger: MechanicTrigger | null) => void;
  // Hype city decision
  cityDecisionPending?: boolean;
  hypeLevel?: number;
  hypeRewards?: number[] | null;
  onResolveCityDecision?: (choice: 'teaser' | 'release') => void;
  cityDecisionBusy?: boolean;
  cityDecisionError?: string | null;
}

type ArrivalPhase = 'travel' | 'ready';

const TILE_COLORS: Record<
  TileType,
  { bg: string; border: string; text: string }
> = {
  concert: {
    bg: 'rgba(99, 102, 241, 0.15)',
    border: 'rgba(99, 102, 241, 0.4)',
    text: '#818CF8',
  },
  festival: {
    bg: 'rgba(234, 179, 8, 0.15)',
    border: 'rgba(234, 179, 8, 0.4)',
    text: '#FCD34D',
  },
  rival_band: {
    bg: 'rgba(239, 68, 68, 0.15)',
    border: 'rgba(239, 68, 68, 0.4)',
    text: '#F87171',
  },
  sold_out: {
    bg: 'rgba(249, 115, 22, 0.15)',
    border: 'rgba(249, 115, 22, 0.4)',
    text: '#FB923C',
  },
};

const CONFETTI_COLORS = ['#F472B6', '#FDE68A', '#60A5FA', '#34D399', '#A78BFA', '#FB7185', '#F97316'];

function ConfettiBurst({ reduceMotion }: { reduceMotion: boolean }) {
  const pieces = useMemo(() => Array.from({ length: 18 }, (_, i) => i), []);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {pieces.map((i) => (
        <ConfettiPiece key={i} index={i} reduceMotion={reduceMotion} />
      ))}
    </View>
  );
}

function ConfettiPiece({ index, reduceMotion }: { index: number; reduceMotion: boolean }) {
  const y = useSharedValue(-10);
  const x = useSharedValue(0);
  const rot = useSharedValue(0);
  const opacity = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    const delay = index * 35;
    const drift = ((index % 7) - 3) * 22;
    opacity.value = withDelay(delay, withSequence(
      withTiming(1, { duration: 120 }),
      withTiming(1, { duration: 900 }),
      withTiming(0, { duration: 500 })
    ));
    y.value = withDelay(delay, withTiming(220 + (index % 5) * 30, { duration: 1600, easing: Easing.out(Easing.quad) }));
    x.value = withDelay(delay, withTiming(drift, { duration: 1600, easing: Easing.out(Easing.sin) }));
    rot.value = withDelay(delay, withTiming(180 + (index % 4) * 90, { duration: 1600 }));
  }, [index, opacity, reduceMotion, rot, x, y]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: x.value }, { translateY: y.value }, { rotate: `${rot.value}deg` }],
  }));
  const color = CONFETTI_COLORS[index % CONFETTI_COLORS.length];
  const left = `${6 + ((index * 17) % 86)}%` as any;
  const size = 6 + (index % 3) * 3;
  const isRound = index % 3 === 0;
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          top: 10,
          left,
          width: isRound ? size : size * 0.6,
          height: isRound ? size : size * 1.6,
          borderRadius: isRound ? size : 2,
          backgroundColor: color,
        },
        style,
      ]}
    />
  );
}

function LiveBadge({ reduceMotion }: { reduceMotion: boolean }) {
  const { t } = useTranslation();
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (reduceMotion) return;
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.08, { duration: 700, easing: Easing.inOut(Easing.sin) }),
        withTiming(1, { duration: 700, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
  }, [pulse, reduceMotion]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  return (
    <Animated.View style={[styles.liveBadge, style]}>
      <View style={styles.liveDot} />
      <Text style={styles.liveText}>{t('tour.ui.live')}</Text>
    </Animated.View>
  );
}

export default function TourLandingModal({
  visible,
  event,
  hideMechanic = false,
  onContinue,
  cityDecisionPending = false,
  hypeLevel = 0,
  hypeRewards = null,
  onResolveCityDecision,
  cityDecisionBusy = false,
  cityDecisionError = null,
}: TourLandingModalProps) {
  const { t } = useTranslation();
  const reduceMotion = !!useReducedMotion();
  const playMode = useGameStore((s) => s.playMode);
  const backstageInterval = useGameStore((s) => s.backstageInterval);
  const [phase, setPhase] = useState<ArrivalPhase>('travel');

  const sequenceKey = event ? `${event.playerId}-${event.tile.cityId}-${event.tile.position}` : 'none';

  useEffect(() => {
    if (!visible || !event) {
      setPhase('travel');
      return;
    }
    setPhase('travel');
  }, [visible, sequenceKey]);

  useEffect(() => {
    if (visible && phase === 'ready' && event) {
      void soundEffects.playReveal();
      setTimeout(() => { void soundEffects.playCrowd(); }, 350);
      try { void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch {}
    }
  }, [visible, phase, sequenceKey]);

  if (!event) return null;

  const { tile, playerName, isActTransition, newActId } = event;
  const { cityId, emoji, tileType, position } = tile;

  const cityName = t(`tour.cities.${cityId}.city`, { defaultValue: cityId });
  const country = t(`tour.cities.${cityId}.country`, { defaultValue: '' });
  const fromCityName = event.fromCityId
    ? t(`tour.cities.${event.fromCityId}.city`, { defaultValue: event.fromCityId })
    : undefined;
  const venueName = t(`tour.cities.${cityId}.venue`, { defaultValue: cityId });
  const realFact = t(`tour.cities.${cityId}.realFact`, { defaultValue: '' });
  const isBackstage =
    playMode === 'digital' &&
    !!backstageInterval &&
    isBackstagePosition(position, backstageInterval);

  const mechanicTrigger = hideMechanic ? null : TILE_MECHANICS[tileType];
  const colors = mechanicTrigger ? TILE_COLORS[tileType] : TILE_COLORS.concert;
  const heroImage = getCityImage(cityId, tileType);

  const rewards = hypeRewards && hypeRewards.length >= 4 ? hypeRewards : [0, 1, 3, 6];
  const hype = Math.max(0, Math.min(3, Number(hypeLevel) || 0));
  const nextHype = Math.min(3, hype + 1);
  const teaserFans = rewards[nextHype] ?? 0;
  const releaseFans = rewards[hype] ?? 0;
  const showCityDecision = cityDecisionPending && phase === 'ready' && !isBackstage;

  const haptic = async (style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) => {
    try { await Haptics.impactAsync(style); } catch {}
  };

  const handleContinue = () => {
    void haptic(Haptics.ImpactFeedbackStyle.Medium);
    onContinue(mechanicTrigger);
  };

  const handleSkip = () => {
    void haptic();
    setPhase('ready');
  };

  const handleNextFromTravel = () => {
    void haptic(Haptics.ImpactFeedbackStyle.Medium);
    setPhase('ready');
  };

  const steps: Array<{ key: ArrivalPhase; label: string }> = [
    { key: 'travel', label: t('tour.ui.stepTravel') },
    { key: 'ready', label: t('tour.ui.stepCity') },
  ];
  const activeStepIndex = steps.findIndex((s) => s.key === phase);

  return (
    <Modal
      visible={visible}
      transparent
      animationType='none'
      onRequestClose={() => {
        if (showCityDecision) return;
        if (phase === 'ready') handleContinue();
        else handleSkip();
      }}
    >
      <View style={styles.overlay}>
        <View style={styles.stepper}>
          {steps.map((step, index) => {
            const active = index === activeStepIndex;
            const done = index < activeStepIndex;
            return (
              <React.Fragment key={step.key}>
                <View style={styles.stepItem}>
                  <View
                    style={[
                      styles.stepDot,
                      active && styles.stepDotActive,
                      done && styles.stepDotDone,
                    ]}
                  >
                    <Text style={[styles.stepDotText, (active || done) && styles.stepDotTextActive]}>
                      {done ? '✓' : index + 1}
                    </Text>
                  </View>
                  <Text style={[styles.stepLabel, active && styles.stepLabelActive]}>{step.label}</Text>
                </View>
                {index < steps.length - 1 && (
                  <View style={[styles.stepLine, done && styles.stepLineDone]} />
                )}
              </React.Fragment>
            );
          })}
        </View>

        {phase === 'travel' ? (
          <Animated.View
            key={`${sequenceKey}-travel`}
            entering={reduceMotion ? undefined : FadeIn.duration(220)}
            style={styles.sceneCard}
          >
            <TravelTransitionScene
              playerName={playerName}
              fromCityName={fromCityName}
              fromEmoji={event.fromEmoji}
              cityName={cityName}
              country={country}
              venueName={venueName}
              emoji={emoji}
              position={position}
              reduceMotion={!!reduceMotion}
              onNext={handleNextFromTravel}
              onSkip={handleSkip}
            />
          </Animated.View>
        ) : (
          <Animated.View
            key={`${sequenceKey}-ready`}
            entering={reduceMotion ? undefined : FadeInDown.duration(420)}
            style={styles.card}
          >
            <ScrollView
              style={styles.scrollArea}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
              {isActTransition && newActId && (
                <View style={styles.actBanner}>
                  <Text style={styles.actBannerText}>{t('tour.ui.actTransition')}</Text>
                  <Text style={styles.actBannerName}>{t(`tour.acts.${newActId}.name`)}</Text>
                  <Text style={styles.actBannerSub}>{t(`tour.acts.${newActId}.subtitle`)}</Text>
                </View>
              )}

              <View style={styles.destinationHero}>
                <Image
                  source={{ uri: heroImage }}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                  transition={400}
                  placeholder={{ blurhash: 'L6PZfSi_.AyE_3t7t7R**0o#DgR4' }}
                />
                <LinearGradient
                  colors={['rgba(5,8,22,0.15)', 'rgba(15,23,42,0.35)', 'rgba(15,23,42,0.92)']}
                  locations={[0, 0.4, 1]}
                  style={StyleSheet.absoluteFill}
                />
                <LinearGradient
                  colors={['rgba(244,114,182,0.25)', 'transparent', 'rgba(56,189,248,0.18)']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
                <ConfettiBurst reduceMotion={reduceMotion} />

                <Animated.View
                  entering={reduceMotion ? undefined : FadeInUp.delay(80).duration(420)}
                  style={styles.heroContent}
                >
                  <View style={styles.heroTopRow}>
                    <View style={styles.stopPill}>
                      <Text style={styles.stopPillText}>{t('tour.ui.stop')} {position}/21</Text>
                    </View>
                    <LiveBadge reduceMotion={reduceMotion} />
                  </View>

                  <Animated.Text
                    entering={reduceMotion ? undefined : ZoomIn.delay(120).duration(420)}
                    style={styles.cityEmoji}
                  >
                    {emoji}
                  </Animated.Text>

                  <Text style={styles.arrivalKicker}>{t('tour.ui.landed')}</Text>
                  <Text style={styles.arrivalTitle} numberOfLines={2} adjustsFontSizeToFit>
                    {cityName}
                  </Text>

                  {isBackstage && (
                    <View style={styles.backstageTagWrap}>
                      <Text style={styles.backstageTag}>🎟️ {t('backstage.title')}</Text>
                      <Text style={styles.backstageTagSub}>{t('backstage.tourScenario')}</Text>
                    </View>
                  )}

                  <Text style={styles.countryName}>{country}</Text>

                  <View style={styles.venueRow}>
                    <Text style={styles.venueIcon}>🎤</Text>
                    <Text style={styles.venueName} numberOfLines={2}>
                      {venueName}
                    </Text>
                  </View>
                </Animated.View>
              </View>

              <View style={styles.playerBanner}>
                <Text style={styles.playerBannerIcon}>🎸</Text>
                <Text style={styles.playerLabel}>
                  {t('tour.ui.playerArrival', { player: playerName })}
                </Text>
              </View>

              {!!realFact && (
                <Animated.View entering={reduceMotion ? undefined : FadeInUp.delay(180).duration(320)} style={styles.factContainer}>
                  <View style={styles.factHeader}>
                    <Text style={styles.factLabel}>💡 {t('tour.ui.factLabel')}</Text>
                    <Text style={styles.factTag}>{t('tour.ui.worldTourTag')}</Text>
                  </View>
                  <Text style={styles.factText}>{realFact}</Text>
                </Animated.View>
              )}
            </ScrollView>

            {showCityDecision ? (
              <Animated.View entering={reduceMotion ? undefined : FadeInUp.delay(120).duration(320)} style={styles.decisionContainer}>
                <View style={styles.hypeMeter}>
                  <Text style={styles.hypeMeterLabel}>{t('hype.label', { defaultValue: 'Hype' })}</Text>
                  <Text style={styles.hypeMeterFlames}>{hype > 0 ? '🔥'.repeat(hype) : '○ ○ ○'}</Text>
                  <Text style={styles.hypeMeterHint}>{t('hype.explain')}</Text>
                  <Text style={styles.hypeMeterState}>
                    {hype <= 0
                      ? t('hype.release.disabled', { defaultValue: 'Necesitas Hype para lanzar un disco' })
                      : t('hype.current', { flames: '🔥'.repeat(hype), defaultValue: `Hype ${'🔥'.repeat(hype)}` })}
                  </Text>
                </View>

                <TouchableOpacity
                  style={[styles.decisionButton, styles.teaserButton, (hype >= 3 || cityDecisionBusy) && styles.decisionButtonDisabled]}
                  onPress={() => { void haptic(Haptics.ImpactFeedbackStyle.Medium); onResolveCityDecision?.('teaser'); }}
                  disabled={hype >= 3 || cityDecisionBusy}
                  activeOpacity={0.85}
                >
                  <View style={styles.decisionButtonRow}>
                    <Text style={styles.decisionEmoji}>🎧</Text>
                    <View style={styles.decisionButtonTextWrap}>
                      <Text style={styles.decisionButtonTitle}>{t('hype.teaser.title', { defaultValue: 'Sacar un teaser' })}</Text>
                      <Text style={styles.decisionButtonDesc}>
                        {hype >= 3
                          ? t('hype.maxed', { defaultValue: 'Hype al máximo' })
                          : `+1 🔥  →  ${'🔥'.repeat(nextHype)} (${teaserFans} fans)`}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.decisionButton, styles.releaseButton, (hype <= 0 || cityDecisionBusy) && styles.decisionButtonDisabled]}
                  onPress={() => { void haptic(Haptics.ImpactFeedbackStyle.Medium); onResolveCityDecision?.('release'); }}
                  disabled={hype <= 0 || cityDecisionBusy}
                  activeOpacity={0.85}
                >
                  <View style={styles.decisionButtonRow}>
                    <Text style={styles.decisionEmoji}>💿</Text>
                    <View style={styles.decisionButtonTextWrap}>
                      <Text style={styles.decisionButtonTitle}>{t('hype.release.title', { defaultValue: 'Lanzar el disco' })}</Text>
                      <Text style={styles.decisionButtonDesc}>
                        {hype <= 0
                          ? t('hype.release.disabled', { defaultValue: 'Necesitas Hype para lanzar un disco' })
                          : `+${releaseFans} fans  ·  🔥→0`}
                      </Text>
                    </View>
                    {hype > 0 && <View style={styles.fansPill}><Text style={styles.fansPillText}>+{releaseFans}</Text></View>}
                  </View>
                </TouchableOpacity>

                {cityDecisionBusy && <Text style={styles.decisionBusy}>{t('common.loading', { defaultValue: '...' })}</Text>}
                {!!cityDecisionError && <Text style={styles.decisionError}>{cityDecisionError}</Text>}
              </Animated.View>
            ) : (
              <TouchableOpacity
                style={styles.button}
                onPress={handleContinue}
                activeOpacity={0.88}
              >
                <LinearGradient
                  colors={['#FDE68A', '#F59E0B']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.buttonGradient}
                >
                  <Text style={styles.buttonText}>
                    {t('tour.ui.continueButton')}  →
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            )}
          </Animated.View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepper: {
    width: '92%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    paddingHorizontal: 8,
  },
  stepItem: {
    alignItems: 'center',
    minWidth: 72,
  },
  stepDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.35)',
    backgroundColor: 'rgba(30,41,59,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  stepDotActive: {
    borderColor: '#FDE68A',
    backgroundColor: '#FDE68A',
  },
  stepDotDone: {
    borderColor: '#86EFAC',
    backgroundColor: 'rgba(34,197,94,0.25)',
  },
  stepDotText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '800',
  },
  stepDotTextActive: {
    color: '#1F2937',
  },
  stepLabel: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
  },
  stepLabelActive: {
    color: '#F8FAFC',
  },
  stepLine: {
    flex: 1,
    height: 2,
    backgroundColor: 'rgba(148,163,184,0.2)',
    marginBottom: 18,
    maxWidth: 40,
  },
  stepLineDone: {
    backgroundColor: '#86EFAC',
  },
  card: {
    backgroundColor: '#0B1120',
    width: '92%',
    maxHeight: '86%',
    borderRadius: 26,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(244,114,182,0.22)',
  },
  sceneCard: {
    width: '92%',
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
    backgroundColor: '#0F172A',
  },
  scrollArea: {
    flexGrow: 0,
  },
  scrollContent: {
    padding: 14,
    alignItems: 'center',
    gap: 10,
  },
  actBanner: {
    width: '100%',
    backgroundColor: 'rgba(139, 92, 246, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.4)',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    marginBottom: 4,
  },
  actBannerText: {
    fontSize: 13,
    color: '#A78BFA',
    fontWeight: '700',
  },
  actBannerName: {
    fontSize: 22,
    fontWeight: '900',
    color: '#C4B5FD',
    letterSpacing: 1,
    marginTop: 4,
  },
  actBannerSub: {
    fontSize: 12,
    color: '#8B5CF6',
    fontStyle: 'italic',
    marginTop: 2,
  },
  destinationHero: {
    width: '100%',
    minHeight: 320,
    borderRadius: 20,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    paddingHorizontal: 18,
    paddingVertical: 18,
    backgroundColor: '#1E1B4B',
  },
  heroContent: {
    alignItems: 'center',
    gap: 4,
  },
  heroTopRow: {
    position: 'absolute',
    top: -130,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stopPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(15,23,42,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  stopPillText: {
    color: '#F8FAFC',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(239,68,68,0.85)',
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
  liveText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  cityEmoji: {
    fontSize: 58,
    marginTop: 8,
    marginBottom: 4,
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 6 },
    textShadowRadius: 16,
  },
  arrivalKicker: {
    color: '#F9A8D4',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginTop: 2,
  },
  arrivalTitle: {
    fontSize: 38,
    fontWeight: '900',
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: 0.5,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 14,
  },
  countryName: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.82)',
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 2,
  },
  venueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(15,23,42,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    maxWidth: '100%',
  },
  venueIcon: { fontSize: 16 },
  venueName: {
    fontSize: 14,
    color: '#FDE68A',
    fontWeight: '700',
    textAlign: 'center',
    flexShrink: 1,
  },
  playerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'stretch',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(30,41,59,0.7)',
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.14)',
  },
  playerBannerIcon: { fontSize: 16 },
  playerLabel: {
    fontSize: 13,
    color: '#CBD5E1',
    fontWeight: '600',
    flexShrink: 1,
  },
  factContainer: {
    width: '100%',
    backgroundColor: 'rgba(234, 179, 8, 0.08)',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(234, 179, 8, 0.22)',
  },
  factHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  factLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FCD34D',
  },
  factTag: {
    fontSize: 9,
    fontWeight: '800',
    color: 'rgba(253,230,138,0.6)',
    letterSpacing: 1,
  },
  factText: {
    fontSize: 13,
    color: '#E2E8F0',
    lineHeight: 20,
  },
  storyContainer: {
    width: '100%',
    backgroundColor: 'rgba(30, 41, 59, 0.75)',
    borderRadius: 14,
    padding: 16,
  },
  storyText: {
    fontSize: 14,
    color: '#CBD5E1',
    lineHeight: 22,
    textAlign: 'left',
  },
  backstageTagWrap: {
    marginTop: 10,
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    borderColor: 'rgba(245, 158, 11, 0.4)',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  backstageTag: {
    color: '#FDE68A',
    fontSize: 13,
    fontWeight: '800',
  },
  backstageTagSub: {
    color: '#FCD34D',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  button: {
    margin: 14,
    marginTop: 8,
    borderRadius: 16,
    overflow: 'hidden',
  },
  buttonGradient: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#1F2937',
    letterSpacing: 0.3,
  },
  decisionContainer: {
    padding: 16,
    paddingTop: 8,
    gap: 10,
  },
  hypeMeter: {
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(249,115,22,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(249,115,22,0.25)',
    marginBottom: 2,
  },
  hypeMeterLabel: {
    color: '#FDBA74',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  hypeMeterFlames: {
    fontSize: 28,
    marginTop: 4,
  },
  hypeMeterHint: {
    color: '#E2E8F0',
    fontSize: 12,
    marginTop: 6,
    textAlign: 'center',
    lineHeight: 17,
  },
  hypeMeterState: {
    color: '#FDBA74',
    fontSize: 11,
    marginTop: 6,
    fontWeight: '700',
  },
  decisionButton: {
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
  },
  teaserButton: {
    backgroundColor: 'rgba(59,130,246,0.18)',
    borderColor: 'rgba(59,130,246,0.45)',
  },
  releaseButton: {
    backgroundColor: 'rgba(249,115,22,0.18)',
    borderColor: 'rgba(249,115,22,0.45)',
  },
  decisionButtonDisabled: {
    opacity: 0.45,
  },
  decisionButtonRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  decisionEmoji: {
    fontSize: 28,
    marginRight: 12,
  },
  decisionButtonTextWrap: {
    flex: 1,
  },
  decisionButtonTitle: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '800',
  },
  decisionButtonDesc: {
    color: '#CBD5E1',
    fontSize: 13,
    marginTop: 4,
  },
  fansPill: {
    backgroundColor: '#F97316',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginLeft: 8,
  },
  fansPillText: {
    color: '#111827',
    fontWeight: '900',
    fontSize: 13,
  },
  decisionBusy: {
    color: '#FDE68A',
    textAlign: 'center',
    fontSize: 12,
  },
  decisionError: {
    color: '#FCA5A5',
    textAlign: 'center',
    fontSize: 12,
  },
});
