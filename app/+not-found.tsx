import React from 'react';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { GlassButton } from '@/components/ui/Glass';
import { theme } from '@/constants/theme';

export default function NotFoundScreen() {
  const { t } = useTranslation();
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t('common.notFound')}</Text>
      <GlassButton primary label={t('common.goHome')} onPress={() => router.replace('/')} style={styles.button} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, gap: 18 },
  title: { color: theme.ink, fontSize: 22, fontWeight: '700', textAlign: 'center' },
  button: { flexGrow: 0 },
});
