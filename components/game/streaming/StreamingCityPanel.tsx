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

  // Solo lo que se puede hacer ahora, igual que en el móvil de cada jugador.
  const choices = [
    ...(hype < hypeMax ? (['teaser'] as const) : []),
    ...(hype > 0 ? (['release'] as const) : []),
    'skip' as const,
  ];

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
          {choices.map((choice) => (
            <GlassButton
              key={choice}
              label={t(`streaming.city.${choice}`)}
              disabled={busy}
              onPress={() => void run(() => gameSessionService.submitCityDecision({ ...decision, choice }))}
            />
          ))}
        </View>
      )}
    </Glass>
  );
}
