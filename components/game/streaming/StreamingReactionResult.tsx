import React from 'react';
import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import ReactionCardEffectText from '@/components/modal/ReactionCardEffectText';
import { Glass } from '@/components/ui/Glass';
import ReactionCardFace from '@/components/ui/ReactionCardFace';
import { REACTION_CARDS } from '@/constants/ReactionCard';
import type { StreamingPlayer, StreamingReactionEvent } from './types';
import { styles } from './styles';

interface Props {
  event: StreamingReactionEvent;
  players: StreamingPlayer[];
}

/** Lo que hizo la última carta, ya con su resultado. */
export default function StreamingReactionResult({ event, players }: Props) {
  const { t } = useTranslation();
  const def = REACTION_CARDS.find((c) => c.type === event.cardType);
  const nameOf = (id?: string | null) => players.find((p) => p.id === id)?.name;
  const holder = nameOf(event.sourcePlayerId);
  const target = nameOf(event.targetPlayerId);
  const leaderIds = event.leaderId ? [event.leaderId] : event.targetPlayerIds ?? [];

  const renderEffect = () => {
    if (event.noEffect) {
      const key = event.reason === 'ALREADY_ACTIVE'
        ? event.reason
        : event.cardType === 'CHARITY_SHOW'
          ? `CHARITY_SHOW_${event.reason === 'LEADER_NO_POINTS' ? 'LEADER' : 'RECIPIENT'}`
          : event.cardType;
      return (
        <Text style={styles.text}>
          {t(`backstage.noEffect.${key}`, { holder, defaultValue: t('backstage.noEffect.GENERIC') })}
        </Text>
      );
    }
    if (event.action === 'unfrozen') {
      return <Text style={styles.text}>{t('streaming.card.unmuted', { holder })}</Text>;
    }
    if (event.cardType === 'COPYRIGHTS') {
      return <Text style={styles.text}>{t('backstage.copyrightsApplied', { holder, target, amount: event.deduction })}</Text>;
    }
    return (
      <ReactionCardEffectText
        cardType={event.cardType}
        names={{ holder, target, leader: leaderIds.map(nameOf).join(', '), recipient: nameOf(event.recipientId) }}
        style={styles.text}
      />
    );
  };

  return (
    <Glass style={styles.cardRow}>
      <ReactionCardFace cardType={event.cardType} width={56} />
      <View style={[styles.grow, styles.tight]}>
        <Text style={styles.playerName}>{def?.label ?? event.cardType}</Text>
        {renderEffect()}
      </View>
    </Glass>
  );
}
