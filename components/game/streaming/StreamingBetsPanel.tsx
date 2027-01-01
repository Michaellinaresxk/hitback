import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import BettingModal from '@/components/modal/BettingModal';
import { Glass, GlassButton } from '@/components/ui/Glass';
import { gameSessionService } from '@/services/GameSessionService';
import type { StreamingPlayer } from './types';
import { styles } from './styles';
import { useStreamingAction } from './useStreamingAction';

interface Props {
  roundNumber: number;
  players: StreamingPlayer[];
  bets: Record<string, { tokenValue?: number }>;
  gmPlayerId: string | null;
  onStartRound: () => Promise<any>;
}

/** El GM solo apuesta por su propio jugador; del resto ve si ya decidieron. */
export default function StreamingBetsPanel({ roundNumber, players, bets, gmPlayerId, onStartRound }: Props) {
  const { t } = useTranslation();
  const { busy, run } = useStreamingAction();
  const [showModal, setShowModal] = useState(false);
  const me = players.find((p) => p.id === gmPlayerId);
  // Sin tokens, o con una carta que lo bloquea, no hay nada que decidir.
  const canBet = (p: StreamingPlayer) => !!p.availableTokens?.length && !p.isFrozen;
  const canDecide = !!me && !bets[me.id] && canBet(me);
  const bettors = players.filter((p) => bets[p.id] || canBet(p));
  const decided = bettors.filter((p) => bets[p.id]).length;

  const placeBet = (tokenValue: number) => {
    if (!me) return;
    setShowModal(false);
    void run(() => gameSessionService.placeBet(me.id, tokenValue));
  };

  const statusOf = (playerId: string) => {
    const bet = bets[playerId];
    if (!bet) return t('streaming.bets.undecided');
    return bet.tokenValue
      ? t('streaming.bets.placed', { amount: bet.tokenValue })
      : t('streaming.bets.declined');
  };

  return (
    <Glass style={styles.panel}>
      <View style={styles.tight}>
        <Text style={styles.title}>{t('streaming.bets.title')}</Text>
        <Text style={styles.mist}>{t('streaming.bets.explain')}</Text>
      </View>

      <View>
        {bettors.map((p) => (
          <View key={p.id} style={styles.playerRow}>
            <Text style={styles.playerName}>{p.name}</Text>
            <Text style={styles.mist}>{statusOf(p.id)}</Text>
          </View>
        ))}
      </View>

      {canDecide && (
        <View style={styles.row}>
          <GlassButton label={t('streaming.bets.bet')} disabled={busy} onPress={() => setShowModal(true)} />
          <GlassButton label={t('streaming.bets.noBet')} disabled={busy} onPress={() => placeBet(0)} />
        </View>
      )}
      {me?.isFrozen && <Text style={styles.mist}>{t('streaming.bets.blocked')}</Text>}

      <GlassButton
        primary
        label={t('streaming.bets.start')}
        hint={t('streaming.bets.ready', { done: decided, total: bettors.length })}
        disabled={busy}
        onPress={() => void run(onStartRound)}
      />

      {me && (
        <BettingModal
          visible={showModal && canDecide}
          onClose={() => setShowModal(false)}
          players={[{ id: me.id, name: me.name, availableTokens: me.availableTokens ?? [], currentBet: 0 }]}
          currentCard={{ roundNumber }}
          onPlaceBet={(_playerId, tokenValue) => placeBet(tokenValue)}
        />
      )}
    </Glass>
  );
}
