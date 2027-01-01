import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Glass, GlassButton } from '@/components/ui/Glass';
import Vinyl from '@/components/ui/Vinyl';
import { theme } from '@/constants/theme';
import type { BSideNotice } from '@/hooks/usePointsActions';

interface LossStreakModalProps {
  /** Sin aviso, el modal está cerrado. */
  notice?: BSideNotice;
  onClose: () => void;
}

/** B-SIDE no es una carta: anima a quien lleva una mala racha y celebra su remontada. */
export default function LossStreakModal({ notice, onClose }: LossStreakModalProps) {
  const { t } = useTranslation();
  const kind = notice?.kind ?? 'active';
  const player = notice?.playerNames.join(', ') ?? '';

  return (
    <Modal visible={!!notice} transparent animationType='fade' onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Glass solid style={styles.card}>
          <Vinyl size={120} playing={kind === 'comeback'} />
          <Text style={styles.title}>{t(`lossStreakModal.${kind}.title`, { player })}</Text>
          <Text style={styles.effect}>{t(`lossStreakModal.${kind}.effect`)}</Text>
          {kind === 'active' && <Text style={styles.effect}>{t('lossStreakModal.active.card')}</Text>}
          <GlassButton primary label={t(`lossStreakModal.${kind}.button`)} onPress={onClose} style={styles.button} />
        </Glass>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: theme.scrim, justifyContent: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 420, alignSelf: 'center', alignItems: 'center', padding: 24, gap: 12 },
  title: { color: theme.ink, fontSize: 26, fontWeight: '700', textAlign: 'center' },
  effect: { color: theme.ink, fontSize: 18, lineHeight: 25, textAlign: 'center' },
  button: { alignSelf: 'stretch', marginTop: 6 },
});
