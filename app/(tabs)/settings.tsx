import LanguageSelector from '@/components/LanguagePicker';
import { Glass, GlassButton } from '@/components/ui/Glass';
import ScreenTitle from '@/components/ui/ScreenTitle';
import { GAME_DURATION_OPTIONS } from '@/constants/Game';
import { theme } from '@/constants/theme';
import { useGameStore } from '@/store/gameStore';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { gameDurationMinutes, setGameDuration } = useGameStore();

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 24 }]}
    >
      <ScreenTitle title={t('settings')} />

      <Glass style={styles.section}>
        <View>
          <Text style={styles.heading}>{t('settingPage.sections.game_config')}</Text>
          <Text style={styles.hint}>{t('settingPage.sections.language_hint')}</Text>
        </View>
        <LanguageSelector />
      </Glass>

      <Glass style={styles.section}>
        <View>
          <Text style={styles.heading}>{t('settingPage.duration.title')}</Text>
          <Text style={styles.hint}>{t('settingPage.duration.hint')}</Text>
        </View>
        <View style={styles.options}>
          {GAME_DURATION_OPTIONS.map((minutes) => (
            <GlassButton
              key={minutes}
              label={t('settingPage.units.min', { count: minutes })}
              selected={gameDurationMinutes === minutes}
              onPress={() => setGameDuration(minutes)}
            />
          ))}
        </View>
      </Glass>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 130, gap: 16 },
  section: { gap: 14 },
  heading: { color: theme.ink, fontSize: 18, fontWeight: '700' },
  hint: { color: theme.mist, fontSize: 14, lineHeight: 20, marginTop: 2 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
});
