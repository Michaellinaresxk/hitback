import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { GlassButton } from '@/components/ui/Glass';
import Vinyl from '@/components/ui/Vinyl';
import { theme } from '@/constants/theme';

/** Pestaña de juego sin partida en marcha. */
export const GameSetupScreen: React.FC = () => {
  const { t } = useTranslation();
  return (
    <View style={styles.container}>
      <Vinyl size={200} />
      <Text style={styles.title}>{t('setupGame.config_game')}</Text>
      <GlassButton
        primary
        label={t('setupGame.start_game')}
        onPress={() => router.replace('/setup-game')}
        style={styles.button}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, gap: 18 },
  title: { color: theme.ink, fontSize: 24, fontWeight: '700' },
  button: { flexGrow: 0 },
});
