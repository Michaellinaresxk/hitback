import React, { useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { useReducedMotion } from 'react-native-reanimated';
import TravelTransitionScene from '@/components/modal/tour/TravelTransitionScene';
import { Glass, GlassButton } from '@/components/ui/Glass';
import { getCityImage } from '@/constants/cityImages';
import { theme } from '@/constants/theme';
import { TILE_MECHANICS } from '@/constants/worldTour';
import { soundEffects } from '@/services/SoundEffectsService';
import { useGameStore } from '@/store/gameStore';
import { BoardTile, MechanicTrigger } from '@/types/worldTour.types';
import { isBackstagePosition } from '@/utils/worldtourUtils';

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
  cityDecisionPending?: boolean;
  hypeLevel?: number;
  hypeRewards?: number[] | null;
  onResolveCityDecision?: (choice: 'teaser' | 'release') => void;
  cityDecisionBusy?: boolean;
  cityDecisionError?: string | null;
}

type ArrivalPhase = 'travel' | 'ready';

const MAX_HYPE = 3;
const DEFAULT_REWARDS = [0, 1, 3, 6];

const tap = () => {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
};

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
    setPhase('travel');
  }, [visible, sequenceKey]);

  useEffect(() => {
    if (!visible || phase !== 'ready' || sequenceKey === 'none') return;
    void soundEffects.playReveal();
    const crowd = setTimeout(() => void soundEffects.playCrowd(), 350);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    return () => clearTimeout(crowd);
  }, [visible, phase, sequenceKey]);

  if (!event) return null;

  const { tile, playerName, isActTransition, newActId, fromCityId } = event;
  const { cityId, tileType, position } = tile;
  const cityText = (id: string, field: string, fallback = '') =>
    t(`tour.cities.${id}.${field}`, { defaultValue: fallback });

  const cityName = cityText(cityId, 'city', cityId);
  const country = cityText(cityId, 'country');
  const realFact = cityText(cityId, 'realFact');
  const isBackstage =
    playMode === 'digital' && !!backstageInterval && isBackstagePosition(position, backstageInterval);

  const rewards = hypeRewards && hypeRewards.length > MAX_HYPE ? hypeRewards : DEFAULT_REWARDS;
  const hype = Math.max(0, Math.min(MAX_HYPE, Number(hypeLevel) || 0));
  const nextHype = Math.min(MAX_HYPE, hype + 1);
  const showCityDecision = cityDecisionPending && phase === 'ready' && !isBackstage;

  const land = () => {
    tap();
    setPhase('ready');
  };
  const handleContinue = () => {
    tap();
    onContinue(hideMechanic ? null : TILE_MECHANICS[tileType]);
  };
  const decide = (choice: 'teaser' | 'release') => {
    tap();
    onResolveCityDecision?.(choice);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType='fade'
      onRequestClose={() => {
        if (showCityDecision) return;
        if (phase === 'ready') handleContinue();
        else land();
      }}
    >
      <View style={styles.overlay}>
        {phase === 'travel' ? (
          <TravelTransitionScene
            key={sequenceKey}
            playerName={playerName}
            fromCityName={fromCityId ? cityText(fromCityId, 'city', fromCityId) : undefined}
            cityName={cityName}
            country={country}
            venueName={cityText(cityId, 'venue', cityId)}
            position={position}
            reduceMotion={reduceMotion}
            onNext={land}
          />
        ) : (
          <Glass solid style={styles.card}>
            <View style={styles.hero}>
              <Image
                source={{ uri: getCityImage(cityId) }}
                style={StyleSheet.absoluteFill}
                contentFit='cover'
                transition={400}
              />
              <LinearGradient
                colors={['rgba(14,21,28,0)', 'rgba(14,21,28,0.88)']}
                style={StyleSheet.absoluteFill}
              />
              <Text style={styles.title} numberOfLines={2} adjustsFontSizeToFit>{cityName}</Text>
              <Text style={styles.heroText}>{cityText(cityId, 'venue', cityId)}, {country}</Text>
            </View>

            <ScrollView style={styles.scroll} contentContainerStyle={styles.body}>
              <View style={styles.line}>
                <Text style={styles.name}>{playerName}</Text>
                <Text style={styles.mist}>{t('tour.ui.stopOf', { pos: position })}</Text>
              </View>
              {isActTransition && newActId && (
                <View>
                  <Text style={styles.name}>{t(`tour.acts.${newActId}.name`)}</Text>
                  <Text style={styles.mist}>{t(`tour.acts.${newActId}.subtitle`)}</Text>
                </View>
              )}
              {isBackstage && <Text style={styles.backstage}>{t('backstage.title')}</Text>}
              {!!realFact && (
                <View>
                  <Text style={styles.name}>{t('tour.ui.factLabel')}</Text>
                  <Text style={styles.mist}>{realFact}</Text>
                </View>
              )}
            </ScrollView>

            <View style={styles.actions}>
              {showCityDecision ? (
                <>
                  <Text style={styles.name}>{t('tour.ui.hypeLevel', { level: hype })}</Text>
                  <Text style={styles.mist}>{t('hype.explain')}</Text>
                  <GlassButton
                    label={t('hype.teaser.title')}
                    hint={
                      hype >= MAX_HYPE
                        ? t('hype.maxed')
                        : t('hype.teaser.desc', { next: nextHype, fans: rewards[nextHype] })
                    }
                    disabled={hype >= MAX_HYPE || cityDecisionBusy}
                    onPress={() => decide('teaser')}
                  />
                  <GlassButton
                    primary={hype > 0}
                    label={t('hype.release.title')}
                    hint={
                      hype <= 0
                        ? t('hype.release.disabled')
                        : t('hype.release.desc', { fans: rewards[hype] })
                    }
                    disabled={hype <= 0 || cityDecisionBusy}
                    onPress={() => decide('release')}
                  />
                  {!!cityDecisionError && <Text style={styles.error}>{cityDecisionError}</Text>}
                </>
              ) : (
                <GlassButton primary label={t('common.continue')} onPress={handleContinue} />
              )}
            </View>
          </Glass>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: theme.scrim, justifyContent: 'center', padding: 18 },
  card: { width: '100%', maxWidth: 440, maxHeight: '90%', alignSelf: 'center', padding: 12, gap: 14 },
  hero: {
    height: 270,
    borderRadius: 18,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    padding: 18,
    backgroundColor: theme.hazeDeep,
  },
  title: { color: theme.ink, fontSize: 48, fontWeight: '800', letterSpacing: -1 },
  heroText: { color: theme.ink, fontSize: 15, lineHeight: 21 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { gap: 12, paddingHorizontal: 8 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  name: { color: theme.ink, fontSize: 16, fontWeight: '700' },
  mist: { color: theme.mist, fontSize: 15, lineHeight: 22 },
  backstage: { color: theme.lamp, fontSize: 18, fontWeight: '700' },
  actions: { gap: 10, padding: 6 },
  error: { color: theme.bad, fontSize: 14, textAlign: 'center' },
});
