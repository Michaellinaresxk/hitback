import React, { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import BettingModal from '@/components/modal/BettingModal';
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
  const canDecide = !!me && !bets[me.id] && !me.isFrozen;
  const decided = players.filter((p) => bets[p.id]).length;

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
    <View style={styles.panel}>
      <Text style={styles.eyebrow}>{t('streaming.bets.title')}</Text>
      <Text style={styles.text}>{t('streaming.bets.explain')}</Text>

      {players.map((p) => (
        <View key={p.id} style={styles.playerRow}>
          <Text style={styles.playerName}>{p.name}</Text>
          <Text style={styles.playerStatus}>{statusOf(p.id)}</Text>
        </View>
      ))}

      {canDecide && (
        <View style={styles.row}>
          <TouchableOpacity
            disabled={busy}
            style={[styles.button, styles.buttonPurple, busy && styles.buttonDisabled]}
            onPress={() => setShowModal(true)}
          >
            <Text style={styles.buttonText}>{t('streaming.bets.bet')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            disabled={busy}
            style={[styles.button, busy && styles.buttonDisabled]}
            onPress={() => placeBet(0)}
          >
            <Text style={styles.buttonText}>{t('streaming.bets.noBet')}</Text>
          </TouchableOpacity>
        </View>
      )}
      {me?.isFrozen && <Text style={styles.text}>{t('streaming.bets.blocked')}</Text>}

      <Text style={[styles.playerName, styles.spaced]}>
        {t('streaming.bets.ready', { done: decided, total: players.length })}
      </Text>
      <TouchableOpacity
        disabled={busy}
        style={[styles.button, styles.buttonGreen, busy && styles.buttonDisabled]}
        onPress={() => run(onStartRound)}
      >
        <Text style={styles.buttonTextDark}>{t('streaming.bets.start')}</Text>
      </TouchableOpacity>

      {me && (
        <BettingModal
          visible={showModal && canDecide}
          onClose={() => setShowModal(false)}
          players={[{ id: me.id, name: me.name, score: me.score, availableTokens: me.availableTokens ?? [], currentBet: 0 }]}
          currentCard={{ roundNumber }}
          onPlaceBet={(_playerId, tokenValue) => placeBet(tokenValue)}
        />
      )}
    </View>
  );
}
