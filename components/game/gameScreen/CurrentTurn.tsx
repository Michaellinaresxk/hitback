import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { theme } from '@/constants/theme';

interface CurrentTurnProps {
  round: number;
  currentPhase: string;
}

export const CurrentTurn: React.FC<CurrentTurnProps> = ({ round }) => {
  const { t } = useTranslation();
  return <Text style={styles.round}>{t('game.round_info', { round })}</Text>;
};

const styles = StyleSheet.create({
  round: { color: theme.mist, fontSize: 15, textAlign: 'center', marginVertical: 10 },
});
