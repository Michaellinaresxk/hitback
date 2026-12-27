import LanguageSelector from '@/components/LanguagePicker';
import { IconSymbol } from '@/components/ui/IconSymbol';
import { GAME_DURATION_OPTIONS } from '@/constants/Game';
import { useGameStore } from '@/store/gameStore';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const { gameDurationMinutes, setGameDuration } = useGameStore();

  return (
    <View style={styles.container}>
      <StatusBar barStyle='light-content' />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <LinearGradient
          colors={['#1E1B4B', '#312E81', '#0B1120']}
          style={styles.hero}
        >
          <Text style={styles.heroEyebrow}>SETUP</Text>
          <Text style={styles.heroTitle}>{t('settings')}</Text>
          <Text style={styles.heroSubtitle}>{t('home.subtitle')}</Text>
        </LinearGradient>

        <View style={styles.content}>
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIcon}><IconSymbol name='globe' size={18} color='#38BDF8' /></View>
              <View>
                <Text style={styles.sectionTitle}>{t('settingPage.sections.game_config')}</Text>
                <Text style={styles.sectionHint}>{t('settingPage.sections.language_hint')}</Text>
              </View>
            </View>
            <View style={styles.card}>
              <LanguageSelector />
            </View>
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIcon, { backgroundColor: 'rgba(245,158,11,0.14)' }]}><IconSymbol name='clock' size={18} color='#FBBF24' /></View>
              <View>
                <Text style={styles.sectionTitle}>{t('settingPage.duration.title')}</Text>
                <Text style={styles.sectionHint}>{t('settingPage.duration.hint')}</Text>
              </View>
            </View>
            <View style={styles.card}>
              <View style={styles.durationSelector}>
                {GAME_DURATION_OPTIONS.map((minutes) => {
                  const selected = gameDurationMinutes === minutes;
                  return (
                    <TouchableOpacity
                      key={minutes}
                      style={[styles.durationOption, selected && styles.durationOptionSelected]}
                      onPress={() => setGameDuration(minutes)}
                      activeOpacity={0.85}
                    >
                      <Text style={[styles.durationLabel, selected && styles.durationLabelSelected]}>
                        {t('settingPage.units.min', { count: minutes })}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>

          <View style={styles.infoCard}>
            <View style={styles.infoIconWrap}>
              <IconSymbol name='info.circle' size={22} color='#60A5FA' />
            </View>
            <View style={styles.infoContent}>
              <Text style={styles.infoTitle}>{t('settingPage.info.dev_title')}</Text>
              <Text style={styles.infoText}>{t('settingPage.info.dev_text')}</Text>
            </View>
          </View>

          <View style={styles.versionSection}>
            <Text style={styles.versionText}>HITBACK v1.0.0 Beta</Text>
            <Text style={styles.versionSubtext}>{t('home.subtitle')}</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B1120' },
  scroll: { paddingBottom: 40 },
  hero: {
    paddingTop: 64,
    paddingHorizontal: 22,
    paddingBottom: 28,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  heroEyebrow: { color: '#A5B4FC', fontSize: 11, fontWeight: '800', letterSpacing: 1.6, marginBottom: 8 },
  heroTitle: { color: '#F8FAFC', fontSize: 34, fontWeight: '900' },
  heroSubtitle: { color: '#C7D2FE', fontSize: 14, marginTop: 6, fontWeight: '600' },
  content: { paddingHorizontal: 18, paddingTop: 20 },
  section: { marginBottom: 20 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 12 },
  sectionIcon: {
    width: 38, height: 38, borderRadius: 12, backgroundColor: 'rgba(56,189,248,0.12)',
    alignItems: 'center', justifyContent: 'center',
  },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#F8FAFC' },
  sectionHint: { fontSize: 12, color: '#94A3B8', marginTop: 2 },
  card: {
    backgroundColor: 'rgba(30,41,59,0.72)',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.12)',
  },
  durationSelector: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  durationOption: {
    paddingVertical: 12, paddingHorizontal: 16, borderRadius: 14,
    backgroundColor: 'rgba(15,23,42,0.55)', borderWidth: 1, borderColor: 'rgba(148,163,184,0.16)',
    minWidth: 84, alignItems: 'center',
  },
  durationOptionSelected: { backgroundColor: 'rgba(245,158,11,0.16)', borderColor: 'rgba(245,158,11,0.45)' },
  durationLabel: { color: '#CBD5E1', fontSize: 14, fontWeight: '700' },
  durationLabelSelected: { color: '#FDE68A' },
  infoCard: {
    flexDirection: 'row', gap: 12, backgroundColor: 'rgba(59,130,246,0.08)',
    borderRadius: 18, padding: 16, borderWidth: 1, borderColor: 'rgba(59,130,246,0.16)', marginTop: 4,
  },
  infoIconWrap: { marginTop: 2 },
  infoContent: { flex: 1 },
  infoTitle: { fontSize: 15, fontWeight: '800', color: '#F8FAFC', marginBottom: 4 },
  infoText: { fontSize: 13, color: '#CBD5E1', lineHeight: 20 },
  versionSection: { alignItems: 'center', paddingVertical: 26 },
  versionText: { fontSize: 13, color: '#64748B', fontWeight: '700' },
  versionSubtext: { fontSize: 12, color: '#64748B', marginTop: 4 },
});
