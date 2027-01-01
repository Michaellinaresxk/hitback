import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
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
    { choice: 'teaser', color: styles.buttonBlue, disabled: hype >= hypeMax },
    { choice: 'release', color: styles.buttonOrange, disabled: hype === 0 },
    { choice: 'skip', color: null, disabled: false },
  ] as const;

  return (
    <View style={[styles.panel, styles.cityPanel]}>
      <Text style={styles.eyebrow}>{t('streaming.city.title')}</Text>
      <Text style={styles.title}>{t('streaming.city.arrived', { player: name })}</Text>
      <Text style={styles.text}>
        {canAct ? t('streaming.city.explain') : t('streaming.city.waiting', { player: name })}
        {'\n'}
        {t('streaming.city.hype', { level: hype, max: hypeMax })}
      </Text>
      {canAct && (
        <View style={styles.row}>
          {options.map(({ choice, color, disabled }) => (
            <TouchableOpacity
              key={choice}
              disabled={busy || disabled}
              style={[styles.button, color, (busy || disabled) && styles.buttonDisabled]}
              onPress={() => run(() => gameSessionService.submitCityDecision({ ...decision, choice }))}
            >
              <Text style={styles.buttonText}>{t(`streaming.city.${choice}`)}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}
