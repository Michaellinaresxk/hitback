import React from 'react';
import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Glass, GlassButton } from '@/components/ui/Glass';
import { gameSessionService } from '@/services/GameSessionService';
import type { StreamingPlayer } from './types';
import { styles } from './styles';
import { useStreamingAction } from './useStreamingAction';

interface Props {
  decision: { playerId: string; position: number };
  player?: StreamingPlayer;
  hypeMax: number;
  canAct: boolean;
}

export default function StreamingCityPanel({ decision, player, hypeMax, canAct }: Props) {
  const { t } = useTranslation();
  const { busy, run } = useStreamingAction();
  const name = player?.name ?? '';
  const hype = player?.hype ?? 0;

  const options = [
    { choice: 'teaser', disabled: hype >= hypeMax },
    { choice: 'release', disabled: hype === 0 },
    { choice: 'skip', disabled: false },
  ] as const;

  return (
    <Glass style={styles.panel}>
      <View style={styles.tight}>
        <Text style={styles.title}>{t('streaming.city.title', { player: name })}</Text>
        <Text style={styles.mist}>
          {canAct ? t('streaming.city.explain') : t('streaming.city.waiting', { player: name })}
        </Text>
        <Text style={styles.mist}>{t('streaming.city.hype', { level: hype, max: hypeMax })}</Text>
      </View>
      {canAct && (
        <View style={styles.row}>
          {options.map(({ choice, disabled }) => (
            <GlassButton
              key={choice}
              label={t(`streaming.city.${choice}`)}
              disabled={busy || disabled}
              onPress={() => void run(() => gameSessionService.submitCityDecision({ ...decision, choice }))}
            />
          ))}
        </View>
      )}
    </Glass>
  );
}
