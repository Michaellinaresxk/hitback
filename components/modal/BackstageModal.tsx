import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Glass, GlassButton } from '@/components/ui/Glass';
import ReactionCardFace from '@/components/ui/ReactionCardFace';
import { REACTION_CARDS } from '@/constants/ReactionCard';
import { theme } from '@/constants/theme';
import type { BackstageCard } from '@/types/backstage.types';
import ReactionCardEffectText, {
  ReactionCardEffectNames,
} from './ReactionCardEffectText';

interface Props {
  visible: boolean;
  card: BackstageCard | null;
  cityName?: string;
  playMode?: 'physical' | 'digital' | null;
  /** Nombres reales para explicar el efecto (portador, líder, objetivo…). */
  playerNames?: ReactionCardEffectNames;
  /** Si la carta no puede hacer nada (p. ej. faltan jugadores), se explica aquí. */
  unavailableReason?: string | null;
  onContinue: () => void;
}

/** Lo que pasó en el backstage. No se puede rechazar: solo se continúa. */
export default function BackstageModal({
  visible,
  card,
  cityName,
  playMode,
  playerNames,
  unavailableReason,
  onContinue,
}: Props) {
  const { t } = useTranslation();
  if (!card) return null;

  const def = REACTION_CARDS.find((item) => item.type === card.cardType);
  const fallbackScene = t(`backstage.scenes.${card.cardType}`, {
    defaultValue: def?.description ?? '',
  });
  // En Stream, MUTE tiene una historia propia (el escándalo / esconderse).
  const scene =
    playMode === 'digital'
      ? t(`backstage.scenesStream.${card.cardType}`, { defaultValue: fallbackScene })
      : fallbackScene;

  return (
    <Modal visible={visible} transparent animationType='fade' onRequestClose={onContinue}>
      <View style={styles.overlay}>
        <Glass solid style={styles.card}>
          <ReactionCardFace cardType={card.cardType} width={112} />
          <View style={styles.heading}>
            <Text style={styles.mist}>
              {t('backstage.title')}: {cityName || t('backstage.stop', { position: card.position })}
            </Text>
            <Text style={styles.title}>{def?.label ?? card.cardType}</Text>
          </View>
          <Text style={styles.mist}>{scene}</Text>
          {unavailableReason ? (
            <Text style={styles.effect}>{unavailableReason}</Text>
          ) : (
            <ReactionCardEffectText
              cardType={card.cardType}
              names={playerNames}
              style={styles.effect}
            />
          )}
          <GlassButton primary label={t('common.continue')} onPress={onContinue} style={styles.button} />
        </Glass>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: theme.scrim, justifyContent: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 420, alignSelf: 'center', alignItems: 'center', padding: 24, gap: 16 },
  heading: { alignItems: 'center', gap: 2 },
  title: { color: theme.ink, fontSize: 26, fontWeight: '700' },
  mist: { color: theme.mist, fontSize: 15, lineHeight: 22, textAlign: 'center' },
  effect: { color: theme.ink, fontSize: 17, lineHeight: 25, textAlign: 'center' },
  button: { alignSelf: 'stretch', marginTop: 4 },
});
