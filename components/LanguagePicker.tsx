import React from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { GlassButton } from '@/components/ui/Glass';
import { changeAppLanguage, SUPPORTED_LANGUAGES } from '@/i18n';

const LANGUAGES = [
  { code: 'es', label: 'Español' },
  { code: 'en', label: 'English' },
  { code: 'pl', label: 'Polski' },
];

export default function LanguageSelector() {
  const { i18n, t } = useTranslation();
  const current = (i18n.resolvedLanguage ?? i18n.language).split('-')[0];

  const handleLanguageChange = async (languageCode: string) => {
    try {
      if (!SUPPORTED_LANGUAGES.includes(languageCode)) {
        throw new Error(`Unsupported language: ${languageCode}`);
      }
      await changeAppLanguage(languageCode);
    } catch (error) {
      console.error('❌ Error changing language:', error);
      Alert.alert(
        t('common.error'),
        t('settingPage.language_save_error'),
      );
    }
  };

  return (
    <View style={styles.list}>
      {LANGUAGES.map(({ code, label }) => (
        <GlassButton
          key={code}
          label={label}
          selected={current === code}
          onPress={() => void handleLanguageChange(code)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
});
