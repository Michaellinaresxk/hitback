import React from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { SCORE_TO_WIN } from '@/constants/Points';
import {
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';

const HERO =
  'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=1200&q=80&auto=format&fit=crop';

export default function HelpScreen() {
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      <StatusBar barStyle='light-content' />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <View style={styles.hero}>
          <Image source={{ uri: HERO }} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} />
          <LinearGradient colors={['rgba(5,8,22,0.35)', 'rgba(11,17,32,0.96)']} style={StyleSheet.absoluteFill} />
          <View style={styles.heroContent}>
            <Text style={styles.heroEyebrow}>{t('help.hero.eyebrow')}</Text>
            <Text style={styles.heroTitle}>{t('help.objective.title').replace('🎯 ', '')}</Text>
            <Text style={styles.heroSubtitle}>{t('help.hero.subtitle')}</Text>
          </View>
        </View>

        <View style={styles.content}>
          <View style={styles.overviewCard}>
            <Text style={styles.overviewIcon}>🎸</Text>
            <Text style={styles.overviewText}>
              <Trans
                i18nKey='help.objective.text'
                values={{ score: SCORE_TO_WIN }}
                components={{ 1: <Text style={styles.highlight} /> }}
              />
            </Text>
          </View>

          <Text style={styles.sectionTitle}>{t('help.setup.title')}</Text>
          <View style={styles.card}>
            {[
              { n: '1', icon: '👥', text: t('help.setup.step1') },
              { n: '2', icon: '🎵', text: t('help.setup.step2') },
              { n: '3', icon: '🚌', text: t('help.setup.step3') },
              { n: '4', icon: '🎤', text: t('help.setup.step4') },
            ].map((item) => (
              <View key={item.n} style={styles.stepItem}>
                <View style={styles.stepIconWrap}><Text style={styles.stepEmoji}>{item.icon}</Text></View>
                <View style={styles.stepBody}>
                  <Text style={styles.stepNumber}>PASO {item.n}</Text>
                  <Text style={styles.stepText}>{item.text}</Text>
                </View>
              </View>
            ))}
          </View>

          <Text style={styles.sectionTitle}>{t('help.flow.title')}</Text>
          <View style={styles.card}>
            <View style={styles.flowBlock}>
              <Text style={styles.flowTitle}>🎶 {t('help.flow.normal_round')}</Text>
              <Text style={styles.flowText}>{t('help.flow.normal_steps')}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.flowBlock}>
              <Text style={styles.flowTitle}>🗺️ {t('help.flow.rotation')}</Text>
              <Text style={styles.flowText}>{t('help.flow.rotation_steps')}</Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>{t('help.tips.title')}</Text>
          <View style={styles.tipsCard}>
            <Text style={styles.tipText}>{t('help.tips.list', { score: SCORE_TO_WIN })}</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B1120' },
  scroll: { paddingBottom: 40 },
  hero: { height: 220, justifyContent: 'flex-end' },
  heroContent: { padding: 22, paddingBottom: 24 },
  heroEyebrow: { color: '#FDE68A', fontSize: 11, fontWeight: '800', letterSpacing: 1.6, marginBottom: 6 },
  heroTitle: { color: '#FFFFFF', fontSize: 34, fontWeight: '900' },
  heroSubtitle: { color: '#CBD5E1', fontSize: 14, marginTop: 6 },
  content: { paddingHorizontal: 18, paddingTop: 18 },
  overviewCard: {
    backgroundColor: 'rgba(245,158,11,0.10)',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.22)',
    marginBottom: 22,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  overviewIcon: { fontSize: 28, marginTop: 2 },
  overviewText: { flex: 1, fontSize: 15, color: '#E2E8F0', lineHeight: 24 },
  highlight: { color: '#FCD34D', fontWeight: '800' },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: '#F8FAFC', marginBottom: 12 },
  card: {
    backgroundColor: 'rgba(30,41,59,0.72)',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.12)',
    marginBottom: 22,
  },
  stepItem: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 14 },
  stepIconWrap: {
    width: 42, height: 42, borderRadius: 14, backgroundColor: 'rgba(99,102,241,0.16)',
    alignItems: 'center', justifyContent: 'center', marginRight: 12,
  },
  stepEmoji: { fontSize: 20 },
  stepBody: { flex: 1 },
  stepNumber: { fontSize: 10, fontWeight: '800', color: '#A5B4FC', letterSpacing: 1, marginBottom: 3 },
  stepText: { fontSize: 14, color: '#E2E8F0', lineHeight: 21 },
  flowBlock: { paddingVertical: 4 },
  flowTitle: { fontSize: 15, fontWeight: '800', color: '#F8FAFC', marginBottom: 8 },
  flowText: { fontSize: 14, color: '#CBD5E1', lineHeight: 22 },
  divider: { height: 1, backgroundColor: 'rgba(148,163,184,0.12)', marginVertical: 14 },
  tipsCard: {
    backgroundColor: 'rgba(56,189,248,0.08)',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(56,189,248,0.18)',
  },
  tipText: { fontSize: 14, color: '#DDE7F3', lineHeight: 24 },
});
