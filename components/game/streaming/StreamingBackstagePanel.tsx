import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import ReactionCardEffectText from '@/components/modal/ReactionCardEffectText';
import { Glass, GlassButton } from '@/components/ui/Glass';
import ReactionCardFace from '@/components/ui/ReactionCardFace';
import { PARTNER_REQUIRED_CARDS, REACTION_CARDS } from '@/constants/ReactionCard';
import { gameSessionService } from '@/services/GameSessionService';
import type { StreamingCard, StreamingPlayer } from './types';
import { styles } from './styles';
import { useStreamingAction } from './useStreamingAction';

interface Props {
  card: StreamingCard;
  players: StreamingPlayer[];
  canAct: boolean;
}

/** Lo que pasó en el backstage. No se puede rechazar: solo se continúa. */
export default function StreamingBackstagePanel({ card, players, canAct }: Props) {
  const { t } = useTranslation();
  const { busy, run } = useStreamingAction();
  const [targetId, setTargetId] = useState<string>();
  const holder = players.find((p) => p.id === card.playerId)?.name ?? '';
  const needsTarget = PARTNER_REQUIRED_CARDS.includes(card.cardType);
  const topScore = Math.max(...players.map((p) => p.score));
  const leaders = players.filter((p) => p.score === topScore);
  const leader = leaders.length === 1 || card.cardType === 'ARTIST_HOLD'
    ? leaders.map((p) => p.name).join(', ')
    : undefined;
  const holderLeads = leaders.some((p) => p.id === card.playerId);

  const renderEffect = () => {
    if (card.cardType === 'ROYALTIES' && holderLeads) {
      return <Text style={styles.text}>{t('backstage.noEffect.ROYALTIES', { holder })}</Text>;
    }
    if (card.cardType === 'COPYRIGHTS') {
      return <Text style={styles.text}>{t('streaming.card.copyrightsPreview', { holder })}</Text>;
    }
    return (
      <ReactionCardEffectText
        cardType={card.cardType}
        names={{
          holder,
          leader,
          // En Streaming, MUTE silencia a quien saca la carta.
          target: card.cardType === 'MUTE' ? holder : players.find((p) => p.id === targetId)?.name,
        }}
        style={styles.text}
      />
    );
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
      <Text style={styles.mist}>
        {t(`backstage.scenesStream.${card.cardType}`, { defaultValue: t(`backstage.scenes.${card.cardType}`) })}
      </Text>
      {renderEffect()}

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
