import React from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Glass, GlassButton } from '@/components/ui/Glass';
import { theme } from '@/constants/theme';
import type { CurrentRound } from '@/services/GameSessionService';

interface PointsAwardModalProps {
  visible: boolean;
  flowState: {
    currentRound?: CurrentRound | null;
    correctAnswer?: string | null;
    trackInfo?: { title: string; artist: string } | null;
  };
  players: Array<{
    id: string;
    name: string;
    currentBet: number;
    isFrozen?: boolean;
  }>;
  onAwardPoints: (playerId: string) => void;
  onWrongAnswer: () => void;
  onClose?: () => void;
  stopBlastActive?: boolean;
  stopBlastHolderId?: string | null;
  duelActive?: boolean;
  duelPlayer1Id?: string | null;
  duelPlayer2Id?: string | null;
}

const PointsAwardModal: React.FC<PointsAwardModalProps> = ({
  visible,
  flowState,
  players,
  onAwardPoints,
  onWrongAnswer,
  onClose,
  stopBlastActive = false,
  stopBlastHolderId = null,
  duelActive = false,
  duelPlayer1Id = null,
  duelPlayer2Id = null,
}) => {
  const { t } = useTranslation();
  const round = flowState.currentRound;
  if (!round) return null;

  const onlyHolder = stopBlastActive && !!stopBlastHolderId;
  const onlyDuelists = !onlyHolder && duelActive && !!duelPlayer1Id && !!duelPlayer2Id;
  const eligiblePlayers = players.filter((player) => {
    if (onlyHolder) return player.id === stopBlastHolderId;
    if (onlyDuelists) return player.id === duelPlayer1Id || player.id === duelPlayer2Id;
    return true;
  });
  const artist = flowState.trackInfo?.artist || round.gameMasterAnswer?.trackArtist;

  const hintFor = (player: PointsAwardModalProps['players'][number]) => {
    if (player.isFrozen) return t('game.special.pausedRound');
    if (player.currentBet > 0) return t('game.modal.player_bet', { amount: player.currentBet });
    return undefined;
  };

  return (
    <Modal visible={visible} transparent animationType='fade' onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Glass solid style={styles.card}>
          <View style={styles.answer}>
            <Text style={styles.mist}>
              {t(`game.questionTypes.${round.question.type}`, { defaultValue: '' })}
            </Text>
            <Text style={styles.answerText}>
              {flowState.correctAnswer || round.gameMasterAnswer?.correct || t('common.loading')}
            </Text>
            {!!artist && <Text style={styles.mist}>{artist}</Text>}
          </View>

          <Text style={styles.question}>
            {t('game.modal.question_label', { points: round.question.points })}
          </Text>
          {onlyHolder && <Text style={styles.mist}>{t('game.special.stopBlastOnlyWinner')}</Text>}
          {onlyDuelists && <Text style={styles.mist}>{t('game.special.duelOnlyWinners')}</Text>}

          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            {eligiblePlayers.map((player) => (
              <GlassButton
                key={player.id}
                label={player.name}
                hint={hintFor(player)}
                disabled={player.isFrozen}
                onPress={() => onAwardPoints(player.id)}
              />
            ))}
          </ScrollView>
          <GlassButton label={t('game.modal.no_winner')} onPress={onWrongAnswer} />
        </Glass>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: theme.scrim, justifyContent: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 440, maxHeight: '88%', alignSelf: 'center', padding: 22, gap: 12 },
  answer: { alignItems: 'center', gap: 4, padding: 16, borderRadius: 18, backgroundColor: theme.well },
  answerText: { color: theme.ink, fontSize: 24, fontWeight: '700', textAlign: 'center' },
  mist: { color: theme.mist, fontSize: 15, lineHeight: 21, textAlign: 'center' },
  question: { color: theme.ink, fontSize: 16, fontWeight: '600', textAlign: 'center' },
  list: { flexGrow: 0, flexShrink: 1 },
  listContent: { gap: 10 },
});

export default PointsAwardModal;
