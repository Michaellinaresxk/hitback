import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { theme } from '@/constants/theme';
import { useGameStore } from '@/store/gameStore';
import { formatTime } from '@/utils/timeFormatter';

interface GameHeaderProps {
  timeLeft: number;
  currentPhase: string;
}

export const GameHeader: React.FC<GameHeaderProps> = ({ timeLeft, currentPhase }) => {
  const { t } = useTranslation();
  const { top } = useSafeAreaInsets();
  const playMode = useGameStore((s) => s.playMode);
  const phase = t(`game.phaseLabels.${currentPhase}`, { defaultValue: t('game.phaseLabels.idle') });

  return (
    <View style={[styles.header, { paddingTop: top + 16 }]}>
      <View>
        <Text style={styles.title}>{phase}</Text>
        {playMode && <Text style={styles.mist}>{t(`setupGame.playMode.${playMode}.name`)}</Text>}
      </View>
      <Text style={styles.timer}>{formatTime(timeLeft)}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingBottom: 12,
  },
  title: { color: theme.ink, fontSize: 24, fontWeight: '700' },
  mist: { color: theme.mist, fontSize: 14, marginTop: 2 },
  timer: { color: theme.mist, fontSize: 20, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
