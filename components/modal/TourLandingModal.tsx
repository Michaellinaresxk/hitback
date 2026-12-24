import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
  useReducedMotion,
} from 'react-native-reanimated';
import { BoardTile, MechanicTrigger, TileType } from '@/types/worldTour.types';
import { useGameStore } from '@/store/gameStore';
import { isBackstagePosition } from '@/utils/worldtourUtils';
import { TILE_MECHANICS } from '@/constants/worldTour';
import TravelTransitionScene from '@/components/modal/tour/TravelTransitionScene';
import VenueArrivalReveal from '@/components/modal/tour/VenueArrivalReveal';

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
}

type ArrivalPhase = 'travel' | 'arrival' | 'ready';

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

export default function TourLandingModal({
  visible,
  event,
  hideMechanic = false,
  onContinue,
}: TourLandingModalProps) {
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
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

  if (!event) return null;

  const { tile, playerName, isActTransition, newActId } = event;
  const { cityId, emoji, tileType, position } = tile;

  const cityName = t(`tour.cities.${cityId}.city`, { defaultValue: cityId });
  const country = t(`tour.cities.${cityId}.country`, { defaultValue: '' });
  const fromCityName = event.fromCityId
    ? t(`tour.cities.${event.fromCityId}.city`, { defaultValue: event.fromCityId })
    : undefined;
  const venueName = t(`tour.cities.${cityId}.venue`, { defaultValue: cityId });
  const story = t(`tour.cities.${cityId}.story`, { defaultValue: '' });
  const realFact = t(`tour.cities.${cityId}.realFact`, { defaultValue: '' });
  const tileTypeName = t(`tour.tileTypes.${tileType}.name`);
  const tileTypeDesc = t(`tour.tileTypes.${tileType}.description`);
  const isBackstage =
    playMode === 'digital' &&
    !!backstageInterval &&
    isBackstagePosition(position, backstageInterval);

  const mechanicTrigger = hideMechanic ? null : TILE_MECHANICS[tileType];
  const colors = mechanicTrigger ? TILE_COLORS[tileType] : TILE_COLORS.concert;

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
    void haptic();
    setPhase('arrival');
  };

  const handleNextFromArrival = () => {
    void haptic();
    setPhase('ready');
  };

  const steps: Array<{ key: ArrivalPhase; label: string }> = [
    { key: 'travel', label: t('tour.ui.stepTravel') },
    { key: 'arrival', label: t('tour.ui.stepArrival') },
    { key: 'ready', label: t('tour.ui.stepCity') },
  ];
  const activeStepIndex = steps.findIndex((s) => s.key === phase);

  return (
    <Modal
      visible={visible}
      transparent
      animationType='none'
      onRequestClose={phase === 'ready' ? handleContinue : handleSkip}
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
        ) : phase === 'arrival' ? (
          <Animated.View
            key={`${sequenceKey}-arrival`}
            entering={reduceMotion ? undefined : FadeIn.duration(220)}
            style={styles.sceneCard}
          >
            <VenueArrivalReveal
              cityName={cityName}
              country={country}
              venueName={venueName}
              emoji={emoji}
              position={position}
              reduceMotion={!!reduceMotion}
            />
            <View style={styles.arrivalActions}>
              <TouchableOpacity style={styles.primaryActionFull} onPress={handleNextFromArrival} activeOpacity={0.85}>
                <Text style={styles.primaryActionText}>{t('tour.ui.showCity')}</Text>
              </TouchableOpacity>
            </View>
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

              <LinearGradient
                colors={['#312E81', '#6D28D9', '#BE185D']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.destinationHero}
              >
                <Animated.View
                  entering={reduceMotion ? undefined : FadeInUp.delay(80).duration(360)}
                  style={styles.heroContent}
                >
                  <Text style={styles.position}>{position}/21</Text>
                  <Text style={styles.cityEmoji}>{emoji}</Text>
                  <Text style={styles.arrivalTitle}>
                    {t('tour.ui.landingTitle', { city: cityName })}
                  </Text>
                  {isBackstage && (
                    <View style={styles.backstageTagWrap}>
                      <Text style={styles.backstageTag}>🎟️ {t('backstage.title')}</Text>
                      <Text style={styles.backstageTagSub}>{t('backstage.tourScenario')}</Text>
                    </View>
                  )}
                  <Text style={styles.countryName}>{country}</Text>
                  <Text style={styles.venueName}>
                    {t('tour.ui.landingVenue', { venue: venueName })}
                  </Text>
                </Animated.View>
              </LinearGradient>

              <View
                style={[
                  styles.tileTypeBadge,
                  { backgroundColor: colors.bg, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.tileTypeText, { color: colors.text }]}>
                  {tileTypeName}
                </Text>
              </View>

              <Text style={styles.playerLabel}>
                {t('tour.ui.playerArrival', { player: playerName })}
              </Text>

              <View style={styles.storyContainer}>
                <Text style={styles.storyText}>{story}</Text>
              </View>

              <View style={styles.factContainer}>
                <Text style={styles.factLabel}>{t('tour.ui.factLabel')}</Text>
                <Text style={styles.factText}>{realFact}</Text>
              </View>

              {mechanicTrigger && (
                <View
                  style={[
                    styles.mechanicPreview,
                    { backgroundColor: colors.bg, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.mechanicText, { color: colors.text }]}>
                    {tileTypeDesc}
                  </Text>
                </View>
              )}
            </ScrollView>

            <TouchableOpacity
              style={[styles.button, { backgroundColor: colors.text }]}
              onPress={handleContinue}
              activeOpacity={0.85}
            >
              <Text style={styles.buttonText}>
                {mechanicTrigger ? tileTypeDesc : t('tour.ui.continueButton')}
              </Text>
            </TouchableOpacity>
          </Animated.View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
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
    backgroundColor: '#0F172A',
    width: '92%',
    maxHeight: '85%',
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
  },
  sceneCard: {
    width: '92%',
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
    backgroundColor: '#0F172A',
  },
  arrivalActions: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    paddingTop: 8,
    backgroundColor: '#0F172A',
  },
  primaryActionFull: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryActionText: {
    color: '#1F2937',
    fontSize: 15,
    fontWeight: '800',
  },
  scrollArea: {
    flexGrow: 0,
  },
  scrollContent: {
    padding: 16,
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
    marginBottom: 8,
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
    minHeight: 230,
    borderRadius: 18,
    justifyContent: 'center',
    overflow: 'hidden',
    paddingHorizontal: 18,
    paddingVertical: 20,
  },
  heroContent: {
    alignItems: 'center',
    gap: 4,
  },
  cityEmoji: {
    fontSize: 54,
    marginTop: 2,
  },
  position: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.75)',
    fontWeight: '600',
  },
  arrivalTitle: {
    fontSize: 23,
    fontWeight: '900',
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  countryName: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.78)',
    fontWeight: '600',
    textAlign: 'center',
  },
  venueName: {
    fontSize: 15,
    color: '#FCE7F3',
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 4,
  },
  tileTypeBadge: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    marginTop: 4,
  },
  tileTypeText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  playerLabel: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
    marginTop: 4,
  },
  storyContainer: {
    width: '100%',
    backgroundColor: 'rgba(30, 41, 59, 0.8)',
    borderRadius: 14,
    padding: 16,
    marginTop: 8,
  },
  storyText: {
    fontSize: 14,
    color: '#CBD5E1',
    lineHeight: 22,
    textAlign: 'left',
  },
  factContainer: {
    width: '100%',
    backgroundColor: 'rgba(234, 179, 8, 0.06)',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(234, 179, 8, 0.15)',
  },
  factLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#EAB308',
    marginBottom: 6,
  },
  factText: {
    fontSize: 13,
    color: '#94A3B8',
    lineHeight: 20,
  },
  mechanicPreview: {
    width: '100%',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    alignItems: 'center',
  },
  mechanicText: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  backstageTagWrap: {
    marginTop: 10,
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    borderColor: 'rgba(245, 158, 11, 0.35)',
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
    paddingVertical: 16,
    alignItems: 'center',
    margin: 16,
    marginTop: 8,
    borderRadius: 14,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#000000',
  },
});
