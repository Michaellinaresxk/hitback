import React from 'react';
import { Text, View } from 'react-native';
import ReactionResultText from '@/components/modal/ReactionResultText';
import { Glass } from '@/components/ui/Glass';
import ReactionCardFace from '@/components/ui/ReactionCardFace';
import { REACTION_CARDS } from '@/constants/ReactionCard';
import type { ReactionEvent } from '@/types/backstage.types';
import type { StreamingPlayer } from './types';
import { styles } from './styles';

interface Props {
  event: ReactionEvent;
  players: StreamingPlayer[];
}

/** Lo que hizo la última carta, ya con su resultado. */
export default function StreamingReactionResult({ event, players }: Props) {
  return (
    <Glass style={styles.cardRow}>
      <ReactionCardFace cardType={event.cardType} width={56} />
      <View style={[styles.grow, styles.tight]}>
        <Text style={styles.playerName}>
          {REACTION_CARDS.find((c) => c.type === event.cardType)?.label ?? event.cardType}
        </Text>
        <ReactionResultText event={event} players={players} style={styles.text} />
      </View>
    </Glass>
  );
}
