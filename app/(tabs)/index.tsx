import { Glass, GlassButton } from '@/components/ui/Glass';
import Vinyl from '@/components/ui/Vinyl';
import { theme } from '@/constants/theme';
import { gameSessionService } from '@/services/GameSessionService';
import { useGameStore } from '@/store/gameStore';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { GameSession } from '@/services/GameSessionService';

export default function HomeScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [savedSession, setSavedSession] = useState<GameSession | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [resumeError, setResumeError] = useState(false);

  const findSavedSession = useCallback(async () => {
    setCheckingSession(true);
    setResumeError(false);
    try {
      const result = await gameSessionService.restoreCurrentSession();
      setSavedSession(result.success ? result.session ?? null : null);
      setResumeError(Boolean(result.error));
    } catch (error) {
      console.error('Unable to check for a saved World Tour:', error);
      setResumeError(true);
    } finally {
      setCheckingSession(false);
    }
  }, []);

  // La pestaña queda montada: al volver hay que mirar si la gira sigue abierta.
  useFocusEffect(useCallback(() => void findSavedSession(), [findSavedSession]));

  const handleResumeTour = async () => {
    try {
      const result = savedSession
        ? { success: true, session: savedSession }
        : await gameSessionService.restoreCurrentSession();
      if (!result.success || !result.session) {
        setResumeError(Boolean(result.error));
        if (result.error) Alert.alert(t('common.error'), t('home.resume_error'));
        else Alert.alert(t('common.error'), t('home.resume_unavailable'));
        return;
      }

      let session = result.session;
      if (session.status === 'created') {
        const started = await gameSessionService.startGame(session.id);
        if (!started.success) {
          throw new Error('Unable to start the saved session');
        }
        session = started.session;
      }

      await useGameStore.getState().restoreGame(session);
      router.push('/game');
    } catch (error) {
      console.error('Unable to resume the saved World Tour:', error);
      Alert.alert(t('common.error'), t('home.resume_error'));
    }
  };

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 20 }]}
    >
      <View style={styles.hero}>
        <Vinyl size={250} playing />
        <Text accessibilityRole='header' style={styles.title}>HITBACK</Text>
        <Text style={styles.description}>{t('home.description')}</Text>
      </View>

      <View style={styles.actions}>
        {checkingSession ? (
          <ActivityIndicator color={theme.mist} />
        ) : savedSession ? (
          <GlassButton
            label={t('home.resume_tour.title')}
            hint={t('home.resume_tour.subtitle')}
            onPress={handleResumeTour}
          />
        ) : resumeError ? (
          <GlassButton label={t('home.resume_error')} onPress={findSavedSession} />
        ) : null}
        <GlassButton
          primary
          label={t('home.new_game.title')}
          hint={t('home.new_game.subtitle')}
          onPress={() => router.push('/setup-game')}
        />
      </View>

      <Glass style={styles.how}>
        <Text style={styles.heading}>{t('home.how_works.title')}</Text>
        {['step1', 'step2', 'step3'].map((step) => (
          <Text key={step} style={styles.step}>{t(`home.how_works.${step}`)}</Text>
        ))}
      </Glass>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 130, gap: 22 },
  hero: { alignItems: 'center' },
  title: { color: theme.ink, fontSize: 52, fontWeight: '700', marginTop: -18 },
  description: { color: theme.mist, fontSize: 16, lineHeight: 24, textAlign: 'center', maxWidth: 340, marginTop: 6 },
  actions: { gap: 12 },
  how: { gap: 12 },
  heading: { color: theme.ink, fontSize: 18, fontWeight: '700' },
  step: { color: theme.mist, fontSize: 15, lineHeight: 23 },
});
