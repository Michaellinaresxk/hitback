import React from 'react';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Glass, GlassButton } from '@/components/ui/Glass';
import { theme } from '@/constants/theme';

interface MainActionProps {
  isLoading: boolean;
  currentPhase: string;
  canStartNextRound: boolean;
  onNextRound: () => void;
  questionVisible: boolean;
  currentRound: { number: number; question?: { type?: string } } | null;
  onStartBetting: () => void;
  onSkipBetting: () => void;
  showBettingButton: boolean;
  onReopenQuestion?: () => void;
}

export const MainAction: React.FC<MainActionProps> = React.memo(
  ({
    isLoading,
    currentPhase,
    canStartNextRound,
    onNextRound,
    questionVisible,
    currentRound,
    onStartBetting,
    onSkipBetting,
    showBettingButton,
    onReopenQuestion,
  }) => {
    const { t } = useTranslation();

    if (isLoading) {
      return (
        <Glass style={styles.card}>
          <ActivityIndicator size='large' color={theme.lamp} />
          <Text style={styles.mist}>{t('game.flow.loading_round')}</Text>
        </Glass>
      );
    }

    // Apuestas: desde la segunda ronda, antes de escuchar la canción.
    if (showBettingButton && currentPhase === 'betting') {
      const questionType = currentRound?.question?.type;
      return (
        <Glass style={styles.card}>
          {questionType && (
            <Text style={styles.title}>{t(`game.questionTypes.${questionType}`, { defaultValue: '' })}</Text>
          )}
          <GlassButton primary label={t('game.flow.skip_bet')} onPress={onSkipBetting} style={styles.button} />
          <GlassButton label={t('game.flow.use_token')} onPress={onStartBetting} style={styles.button} />
        </Glass>
      );
    }

    if (currentPhase === 'audio') {
      return (
        <Glass style={styles.card}>
          <Text style={styles.title}>{t('game.flow.listening')}</Text>
          <Text style={styles.mist}>{t('game.flow.prepare_to_answer')}</Text>
        </Glass>
      );
    }

    if (currentPhase === 'question' && questionVisible) {
      return (
        <Glass style={styles.card}>
          <Text style={styles.title}>{t('game.flow.waiting_for_answer')}</Text>
          <Text style={styles.mist}>{t('game.flow.select_correct_player')}</Text>
          {onReopenQuestion && (
            <GlassButton
              primary
              label={t('gameScreen.reopenQuestion')}
              onPress={onReopenQuestion}
              style={styles.button}
            />
          )}
        </Glass>
      );
    }

    if (currentPhase === 'answer' && !canStartNextRound) {
      return (
        <Glass style={styles.card}>
          <Text style={styles.title}>{t('game.flow.answer_revealed')}</Text>
          <Text style={styles.mist}>{t('game.flow.preparing_next_round')}</Text>
        </Glass>
      );
    }

    return (
      <Glass style={styles.card}>
        <Text style={styles.mist}>
          {currentRound
            ? t('game.flow.round_completed', { round: currentRound.number })
            : t('game.flow.ready')}
        </Text>
        <GlassButton
          primary
          label={currentRound ? t('game.flow.next_round') : t('game.flow.start_first_round')}
          onPress={onNextRound}
          style={styles.button}
        />
      </Glass>
    );
  },
);

MainAction.displayName = 'MainAction';

const styles = StyleSheet.create({
  card: { marginHorizontal: 18, marginBottom: 18, alignItems: 'center', gap: 12 },
  title: { color: theme.ink, fontSize: 20, fontWeight: '700', textAlign: 'center' },
  mist: { color: theme.mist, fontSize: 15, textAlign: 'center' },
  button: { alignSelf: 'stretch' },
});
