import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Glass } from '@/components/ui/Glass';
import { theme } from '@/constants/theme';

interface GamePotProps {
  tokens: number;
}

export const GamePot: React.FC<GamePotProps> = ({ tokens }) => {
  const { t } = useTranslation();
  if (tokens <= 0) return null;

  return (
    <Glass style={styles.pot}>
      <Text style={styles.label}>{t('game.pot_label')}</Text>
      <Text style={styles.count}>{t('game.tokens_count', { count: tokens })}</Text>
    </Glass>
  );
};

const styles = StyleSheet.create({
  pot: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginHorizontal: 18,
    marginBottom: 12,
    paddingVertical: 12,
  },
  label: { color: theme.mist, fontSize: 15 },
  count: { color: theme.ink, fontSize: 15, fontWeight: '700' },
});
