import React from 'react';
import { Text } from 'react-native';
import type { StyleProp, TextStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { ReactionEvent } from '@/types/backstage.types';
import ReactionCardEffectText from './ReactionCardEffectText';

interface Props {
  event: ReactionEvent;
  /** Con los mismos ids que usa el evento (los del backend). */
  players: { id: string; name: string }[];
  style?: StyleProp<TextStyle>;
}

/** Lo que hace una Reaction Card con los nombres reales, también si no tuvo efecto. */
export default function ReactionResultText({ event, players, style }: Props) {
  const { t } = useTranslation();
  const nameOf = (id?: string | null) => players.find((p) => p.id === id)?.name;
  const drawn = (id?: string | null, total = 1) => {
    const player = nameOf(id);
    return player && total > 1 ? t('backstage.drawn', { player, total }) : player;
  };
  const holder = nameOf(event.sourcePlayerId);
  const target = nameOf(event.targetPlayerId);

  if (event.noEffect) {
    const key = event.reason === 'ALREADY_ACTIVE'
      ? event.reason
      : event.cardType === 'CHARITY_SHOW'
        ? `CHARITY_SHOW_${event.reason === 'LEADER_NO_POINTS' ? 'LEADER' : 'RECIPIENT'}`
        : event.cardType;
    return (
      <Text style={style}>
        {t(`backstage.noEffect.${key}`, { holder, defaultValue: t('backstage.noEffect.GENERIC') })}
      </Text>
    );
  }
  if (event.action === 'unfrozen') {
    return <Text style={style}>{t('streaming.card.unmuted', { holder })}</Text>;
  }
  if (event.cardType === 'COPYRIGHTS') {
    return (
      <Text style={style}>
        {event.deduction === undefined
          ? t('streaming.card.copyrightsPreview', { holder, target })
          : t('backstage.copyrightsApplied', { holder, target, amount: event.deduction })}
      </Text>
    );
  }
  return (
    <ReactionCardEffectText
      cardType={event.cardType}
      names={{
        holder,
        target,
        leader: drawn(event.leaderId, event.tiedLeaders),
        recipient: drawn(event.recipientId, event.tiedRecipients),
      }}
      style={style}
    />
  );
}
