import { Glass } from '@/components/ui/Glass';
import ScreenTitle from '@/components/ui/ScreenTitle';
import { SCORE_TO_WIN } from '@/constants/Points';
import { theme } from '@/constants/theme';
import React from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function HelpScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const flow = [
    ['help.flow.normal_round', 'help.flow.normal_steps'],
    ['help.flow.bets', 'help.flow.bets_text'],
    ['help.flow.rotation', 'help.flow.rotation_steps'],
    ['backstage.title', 'help.flow.backstage_text'],
  ];

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 24 }]}
    >
      <ScreenTitle title={t('help.hero.title')} subtitle={t('help.hero.subtitle')} />

      <Glass style={styles.section}>
        <Text style={styles.heading}>{t('help.objective.title')}</Text>
        <Text style={styles.text}>
          <Trans
            i18nKey='help.objective.text'
            values={{ score: SCORE_TO_WIN }}
            components={{ 1: <Text style={styles.strong} /> }}
          />
        </Text>
      </Glass>

      <Glass style={styles.section}>
        <Text style={styles.heading}>{t('help.setup.title')}</Text>
        {['step1', 'step2', 'step3'].map((step, index) => (
          <View key={step} style={styles.step}>
            <Text style={styles.number}>{index + 1}</Text>
            <Text style={[styles.text, styles.stepText]}>{t(`help.setup.${step}`)}</Text>
          </View>
        ))}
      </Glass>

      <Glass style={styles.flow}>
        {flow.map(([title, text]) => (
          <View key={title} style={styles.rule}>
            <Text style={styles.heading}>{t(title)}</Text>
            <Text style={styles.text}>{t(text)}</Text>
          </View>
        ))}
      </Glass>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 130, gap: 16 },
  section: { gap: 12 },
  flow: { gap: 20 },
  rule: { gap: 4 },
  heading: { color: theme.ink, fontSize: 18, fontWeight: '700' },
  text: { color: theme.mist, fontSize: 15, lineHeight: 23 },
  strong: { color: theme.ink, fontWeight: '700' },
  step: { flexDirection: 'row', gap: 14 },
  number: { color: theme.ink, fontSize: 18, fontWeight: '700', width: 14, lineHeight: 23 },
  stepText: { flex: 1 },
});
