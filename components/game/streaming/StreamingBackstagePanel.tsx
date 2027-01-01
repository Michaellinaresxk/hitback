import React, { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import ReactionCardEffectText from '@/components/modal/ReactionCardEffectText';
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

export default function StreamingBackstagePanel({ card, players, canAct }: Props) {
  const { t } = useTranslation();
  const { busy, run } = useStreamingAction();
  const [pickingTarget, setPickingTarget] = useState(false);
  const def = REACTION_CARDS.find((c) => c.type === card.cardType);
  const holder = players.find((p) => p.id === card.playerId)?.name ?? '';
  const topScore = Math.max(...players.map((p) => p.score));
  const leaders = players.filter((p) => p.score === topScore);
  const leader = leaders.length === 1 || card.cardType === 'ARTIST_HOLD'
    ? leaders.map((p) => p.name).join(', ')
    : undefined;
  const holderLeads = leaders.some((p) => p.id === card.playerId);

  const use = (targetPlayerId?: string) => {
    setPickingTarget(false);
    void run(() =>
      gameSessionService.applyReactionCard({
        sourcePlayerId: card.playerId,
        cardType: card.cardType,
        targetPlayerId,
      }),
    );
  };

  const renderEffect = () => {
    if (card.cardType === 'ROYALTIES' && holderLeads) {
      return <Text style={styles.effect}>{t('backstage.noEffect.ROYALTIES')}</Text>;
    }
    if (card.cardType === 'COPYRIGHTS') {
      return <Text style={styles.effect}>{t('streaming.card.copyrightsPreview', { holder })}</Text>;
    }
    return (
      <ReactionCardEffectText
        cardType={card.cardType}
        // En Streaming, MUTE silencia a quien saca la carta.
        names={{ holder, leader, target: card.cardType === 'MUTE' ? holder : undefined }}
        style={styles.effect}
      />
    );
  };

  return (
    <View style={[styles.panel, styles.cardPanel]}>
      <Text style={styles.eyebrow}>🎟️ {t('backstage.title')} · {holder} · {card.position}</Text>
      <Text style={styles.title}>{def?.emoji} {def?.label ?? card.cardType}</Text>
      <Text style={styles.text}>
        {t(`backstage.scenesStream.${card.cardType}`, { defaultValue: t(`backstage.scenes.${card.cardType}`) })}
      </Text>
      <Text style={styles.eyebrow}>{t('backstage.effectLabel')}</Text>
      {renderEffect()}

      {!canAct && <Text style={styles.text}>{t('streaming.card.waiting', { player: holder })}</Text>}

      {canAct && !pickingTarget && (
        <View style={styles.row}>
          <TouchableOpacity
            disabled={busy}
            style={[styles.button, styles.buttonOrange, busy && styles.buttonDisabled]}
            onPress={() => (PARTNER_REQUIRED_CARDS.includes(card.cardType) ? setPickingTarget(true) : use())}
          >
            <Text style={styles.buttonText}>{t('backstage.useCard')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            disabled={busy}
            style={[styles.button, busy && styles.buttonDisabled]}
            onPress={() => run(() => gameSessionService.discardBackstageCard(card.playerId))}
          >
            <Text style={styles.buttonText}>{t('backstage.discard')}</Text>
          </TouchableOpacity>
        </View>
      )}

      {canAct && pickingTarget && (
        <View>
          <Text style={styles.text}>{t('backstage.selectTarget')}</Text>
          <View style={styles.row}>
            {players.filter((p) => p.id !== card.playerId).map((p) => (
              <TouchableOpacity key={p.id} style={[styles.button, styles.buttonPurple]} onPress={() => use(p.id)}>
                <Text style={styles.buttonText}>{p.name}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={styles.button} onPress={() => setPickingTarget(false)}>
              <Text style={styles.buttonText}>{t('bettingModal.buttons.cancel')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}
