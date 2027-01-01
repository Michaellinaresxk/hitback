import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Glass, GlassButton } from '@/components/ui/Glass';
import Vinyl from '@/components/ui/Vinyl';
import { theme } from '@/constants/theme';
import ReactionCardEffectText from './ReactionCardEffectText';

interface LossStreakModalProps {
  visible: boolean;
  /** Jugadores con B-Side activo. */
  playerNames: string[];
  onClose: () => void;
  /** 'digital' = Streaming (sin mazo físico). */
  playMode?: 'physical' | 'digital' | null;
}

export default function LossStreakModal({
  visible,
  playerNames,
  onClose,
  playMode = null,
}: LossStreakModalProps) {
  const { t } = useTranslation();
  const isMultiple = playerNames.length > 1;
  const isDigital = playMode === 'digital';
  const instruction = isMultiple ? 'multipleInstruction' : 'singleInstruction';
  const delivered = isMultiple ? 'multipleDelivered' : 'singleDelivered';

  return (
    <Modal visible={visible} transparent animationType='fade' onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Glass solid style={styles.card}>
          <Vinyl size={120} />
          <Text style={styles.title}>{t('lossStreakModal.title')}</Text>
          <Text style={styles.mist}>
            {isMultiple
              ? t('lossStreakModal.multiplePlayers', { count: playerNames.length })
              : t('lossStreakModal.singlePlayer')}
          </Text>
          {playerNames.map((name) => (
            <ReactionCardEffectText key={name} cardType='B_SIDE' names={{ player: name }} style={styles.effect} />
          ))}
          {!isDigital && <Text style={styles.mist}>{t(`lossStreakModal.${instruction}`)}</Text>}
          <GlassButton
            primary
            label={isDigital ? t('common.continue') : t(`lossStreakModal.${delivered}`)}
            onPress={onClose}
            style={styles.button}
          />
        </Glass>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: theme.scrim, justifyContent: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 420, alignSelf: 'center', alignItems: 'center', padding: 24, gap: 12 },
  title: { color: theme.ink, fontSize: 24, fontWeight: '700' },
  mist: { color: theme.mist, fontSize: 15, lineHeight: 22, textAlign: 'center' },
  effect: { color: theme.ink, fontSize: 17, lineHeight: 24, textAlign: 'center' },
  button: { alignSelf: 'stretch', marginTop: 6 },
});
