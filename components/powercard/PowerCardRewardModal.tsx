import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Glass, GlassButton } from '@/components/ui/Glass';
import { theme } from '@/constants/theme';
import type { ComboCardAwarded } from '@/hooks/useComboFlow';

interface PowerCardRewardModalProps {
  visible: boolean;
  onConfirm: () => void;
  playerName: string;
  card: ComboCardAwarded | null;
}

/** Carta obtenida por combo en modo Streaming: sin cámara, solo lectura y confirmación. */
export function PowerCardRewardModal({ visible, onConfirm, playerName, card }: PowerCardRewardModalProps) {
  const { t } = useTranslation();
  if (!card) return null;

  const scoreChange = card.effectOnDraw?.scoreChange ?? 0;

  return (
    <Modal visible={visible} transparent animationType='fade' onRequestClose={onConfirm}>
      <View style={styles.overlay}>
        <Glass solid style={styles.card}>
          <Text style={styles.mist}>{t('powerCardReward.awardedTo', { player: playerName })}</Text>
          <Text style={styles.title}>{card.name}</Text>
          <Text style={styles.effect}>{card.description}</Text>
          <Text style={styles.mist}>
            {scoreChange !== 0
              ? t('powerCardReward.immediateEffect', { points: scoreChange })
              : t('powerCardReward.storedEffect')}
          </Text>
          <GlassButton primary label={t('common.continue')} onPress={onConfirm} style={styles.button} />
        </Glass>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: theme.scrim, justifyContent: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 420, alignSelf: 'center', alignItems: 'center', padding: 24, gap: 12 },
  title: { color: theme.ink, fontSize: 26, fontWeight: '700', textAlign: 'center' },
  effect: { color: theme.ink, fontSize: 17, lineHeight: 24, textAlign: 'center' },
  mist: { color: theme.mist, fontSize: 15, lineHeight: 22, textAlign: 'center' },
  button: { alignSelf: 'stretch', marginTop: 6 },
});
