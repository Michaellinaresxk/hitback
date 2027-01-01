import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import ReactionResultText from '@/components/modal/ReactionResultText';
import { Glass, GlassButton } from '@/components/ui/Glass';
import ReactionCardFace from '@/components/ui/ReactionCardFace';
import { PARTNER_REQUIRED_CARDS, REACTION_CARDS } from '@/constants/ReactionCard';
import { gameSessionService } from '@/services/GameSessionService';
import type { ReactionEvent } from '@/types/backstage.types';
import type { StreamingCard, StreamingPlayer } from './types';
import { styles } from './styles';
import { useStreamingAction } from './useStreamingAction';

interface Props {
  card: StreamingCard;
  players: StreamingPlayer[];
  canAct: boolean;
  /** Lo que la tele enseña antes del vuelo. */
  extraWaitMs: number;
}

/** Lo que tarda el avión en la tele (FLIGHT_MS en la web). */
const TV_FLIGHT_MS = 5000;

/** Lo que pasó en el backstage. No se puede rechazar: solo se continúa. */
export default function StreamingBackstagePanel({ card, players, canAct, extraWaitMs }: Props) {
  const { t } = useTranslation();
  const { busy, run } = useStreamingAction();
  const [targetId, setTargetId] = useState<string>();
  const [revealed, setRevealed] = useState(false);
  const holder = players.find((p) => p.id === card.playerId)?.name ?? '';
  const needsTarget = PARTNER_REQUIRED_CARDS.includes(card.cardType);
  // La tele enseña antes el viaje: el móvil no debe adelantar la carta.
  useEffect(() => {
    const timer = setTimeout(() => setRevealed(true), extraWaitMs + TV_FLIGHT_MS);
    return () => clearTimeout(timer);
    // Solo cuenta lo que faltaba al aparecer la carta.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!revealed) {
    return (
      <Glass style={styles.panel}>
        <Text style={styles.title}>{t('backstage.title')}: {holder}</Text>
        <Text style={styles.text}>{t('streaming.card.watchTv')}</Text>
      </Glass>
    );
  }

  const nobodyToTakeFrom =
    (card.cardType === 'ROYALTIES' && !card.leaderId) || (card.cardType === 'COPYRIGHTS' && !card.targetPlayerId);
  const upcoming: ReactionEvent = {
    ...card,
    sourcePlayerId: card.playerId,
    // En Streaming, MUTE silencia a quien saca la carta.
    targetPlayerId: card.cardType === 'MUTE' ? card.playerId : card.targetPlayerId ?? targetId,
    noEffect: nobodyToTakeFrom,
  };

  return (
    <Glass style={styles.panel}>
      <View style={styles.cardRow}>
        <ReactionCardFace cardType={card.cardType} />
        <View style={[styles.grow, styles.tight]}>
          <Text style={styles.mist}>{t('backstage.title')}: {holder}</Text>
          <Text style={styles.title}>
            {REACTION_CARDS.find((c) => c.type === card.cardType)?.label ?? card.cardType}
          </Text>
        </View>
      </View>
      <ReactionResultText event={upcoming} players={players} style={styles.text} />

      {!canAct && <Text style={styles.mist}>{t('streaming.card.waiting', { player: holder })}</Text>}

      {canAct && needsTarget && (
        <View style={styles.panel}>
          <Text style={styles.mist}>{t('backstage.selectTarget')}</Text>
          <View style={styles.row}>
            {players.filter((p) => p.id !== card.playerId).map((p) => (
              <GlassButton key={p.id} label={p.name} selected={targetId === p.id} onPress={() => setTargetId(p.id)} />
            ))}
          </View>
        </View>
      )}
      {canAct && (
        <GlassButton
          primary
          label={t('common.continue')}
          disabled={busy || (needsTarget && !targetId)}
          onPress={() => void run(() =>
            gameSessionService.applyReactionCard({
              sourcePlayerId: card.playerId,
              cardType: card.cardType,
              targetPlayerId: targetId,
            }),
          )}
        />
      )}
    </Glass>
  );
}
