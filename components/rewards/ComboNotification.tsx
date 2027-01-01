import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Glass, GlassButton } from '@/components/ui/Glass';
import Vinyl from '@/components/ui/Vinyl';
import { theme } from '@/constants/theme';

interface ComboNotificationProps {
  visible: boolean;
  onClose: () => void;
  comboDescription: string;
}

export function ComboNotification({ visible, onClose, comboDescription }: ComboNotificationProps) {
  const { t } = useTranslation();
  if (!visible) return null;

  return (
    <Modal visible transparent animationType='fade' onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Glass solid style={styles.card}>
          <Vinyl size={150} playing />
          <Text style={styles.title}>{t('rewards.combo')}</Text>
          <Text style={styles.text}>{comboDescription}</Text>
          <GlassButton primary label={t('common.continue')} onPress={onClose} style={styles.button} />
        </Glass>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: theme.scrim, justifyContent: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 420, alignSelf: 'center', alignItems: 'center', padding: 24, gap: 10 },
  title: { color: theme.ink, fontSize: 28, fontWeight: '700' },
  text: { color: theme.mist, fontSize: 16, lineHeight: 23, textAlign: 'center' },
  button: { alignSelf: 'stretch', marginTop: 8 },
});
