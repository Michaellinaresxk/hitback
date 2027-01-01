import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { Glass, GlassButton } from '@/components/ui/Glass';
import { SCORE_TO_WIN } from '@/constants/Points';
import { gradients, theme } from '@/constants/theme';
import { useGameStore } from '@/store/gameStore';
import type { Player } from '@/store/types/gameStoreTypes';
import { hitsToNextBackstage } from '@/utils/worldtourUtils';

const TOTAL_STOPS = 21;

interface PlayerScoreboardProps {
  /** Ya ordenados de mayor a menor puntuación. */
  players: Player[];
  onUsePowerCard: (playerId: string, cardId: string) => void;
  canUsePowerCards: boolean;
  stopBlastHolderId?: string | null;
  featuringPlayerId?: string | null;
  featuringTargetId?: string | null;
  duelPlayer1Id?: string | null;
  duelPlayer2Id?: string | null;
  onPlayerPress?: (player: { id: string; name: string; score: number }) => void;
}

export default function PlayerScoreboard({
  players,
  onUsePowerCard,
  canUsePowerCards,
  stopBlastHolderId,
  featuringPlayerId,
  featuringTargetId,
  duelPlayer1Id,
  duelPlayer2Id,
  onPlayerPress,
}: PlayerScoreboardProps) {
  const { t } = useTranslation();
  const getPlayerAlliance = useGameStore((s) => s.getPlayerAlliance);
  const playMode = useGameStore((s) => s.playMode);
  const backstageInterval = useGameStore((s) => s.backstageInterval);

  const leader = players[0];
  const duelists = duelPlayer1Id && duelPlayer2Id ? [duelPlayer1Id, duelPlayer2Id] : null;
  const nameOf = (id?: string | null) => players.find((player) => player.id === id)?.name;

  const isBlocked = (id: string) =>
    (!!stopBlastHolderId && stopBlastHolderId !== id) || (!!duelists && !duelists.includes(id));

  /** Lo que afecta ahora mismo al jugador, en palabras. */
  const statusesOf = (player: Player): string[] => {
    const alliance = getPlayerAlliance(player.id);
    const hold = player.artistHoldRoundsLeft ?? 0;
    const inFeaturing = player.id === featuringPlayerId || player.id === featuringTargetId;
    const nearBackstage =
      playMode === 'digital' &&
      !!backstageInterval &&
      hitsToNextBackstage(player.boardPosition ?? 0, backstageInterval) === 1;

    return [
      player.isCurrentTurn && t('game.scoreboard.turn'),
      player.currentBet > 0 && t('game.scoreboard.bet', { amount: player.currentBet }),
      player.boostActive && t('game.scoreboard.boost'),
      player.isFrozen && t('game.scoreboard.paused'),
      hold > 0 && t('game.scoreboard.hold', { count: hold }),
      !player.isFrozen && isBlocked(player.id) && t('game.scoreboard.blocked'),
      duelists?.includes(player.id) && t('game.scoreboard.duel'),
      inFeaturing && t('game.scoreboard.featuring'),
      alliance && t('game.scoreboard.alliance', { count: alliance.roundsLeft }),
      player.bSideActive && t('game.scoreboard.bSide'),
      (player.hype ?? 0) > 0 && t('game.scoreboard.hype', { level: player.hype }),
      nearBackstage && t('backstage.oneHitAway'),
    ].filter((status): status is string => !!status);
  };

  const detailsOf = (player: Player) =>
    [
      t('game.scoreboard.stop', { pos: player.boardPosition ?? 0, total: TOTAL_STOPS }),
      t('game.scoreboard.tokens', { count: player.availableTokens?.length ?? 0 }),
      (player.consecutiveWins ?? 0) > 1 && t('game.scoreboard.streak', { count: player.consecutiveWins }),
      (player.lossStreak ?? 0) > 1 &&
        !player.bSideActive &&
        t('game.scoreboard.misses', { count: player.lossStreak }),
    ].filter((detail): detail is string => !!detail);

  return (
    <Glass style={styles.board}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('game.scoreboard.title')}</Text>
        <Text style={styles.mist}>{t('game.scoreboard.target', { score: SCORE_TO_WIN })}</Text>
      </View>

      {!!stopBlastHolderId && (
        <Text style={styles.banner}>
          {t('game.scoreboard.onlyAnswers', { player: nameOf(stopBlastHolderId) })}
        </Text>
      )}
      {duelists && (
        <Text style={styles.banner}>
          {t('game.scoreboard.duelBanner', { a: nameOf(duelists[0]), b: nameOf(duelists[1]) })}
        </Text>
      )}

      {players.map((player, index) => {
        const isLeader = index === 0 && player.score > 0;
        const dimmed = player.isFrozen || isBlocked(player.id);
        const statuses = statusesOf(player);
        const cards = (player.powerCards ?? []).filter((card) => card.currentUses < card.usageLimit);

        return (
          <Pressable
            key={player.id}
            accessibilityRole={onPlayerPress ? 'button' : undefined}
            disabled={!onPlayerPress}
            onPress={() => onPlayerPress?.({ id: player.id, name: player.name, score: player.score })}
            style={({ pressed }) => [styles.player, pressed && styles.pressed, dimmed && styles.dimmed]}
          >
            <View style={styles.row}>
              <Text style={styles.position}>{index + 1}</Text>
              <View style={styles.info}>
                <Text style={styles.name} numberOfLines={1}>{player.name}</Text>
                <View style={styles.details}>
                  {detailsOf(player).map((detail) => (
                    <Text key={detail} style={styles.mist}>{detail}</Text>
                  ))}
                </View>
              </View>
              <View style={styles.score}>
                <Text style={[styles.scoreValue, isLeader && styles.leader]}>{player.score}</Text>
                <Text style={styles.mist}>{t('game.scoreboard.fans')}</Text>
              </View>
            </View>

            <View style={styles.track}>
              <LinearGradient
                colors={isLeader ? gradients.lamp : gradients.raised}
                style={[styles.fill, { width: `${Math.min((player.score / SCORE_TO_WIN) * 100, 100)}%` }]}
              />
            </View>

            {statuses.length > 0 && (
              <View style={styles.chips}>
                {statuses.map((status) => (
                  <Text key={status} style={styles.chip}>{status}</Text>
                ))}
              </View>
            )}

            {cards.length > 0 && (
              <View style={styles.chips}>
                {cards.map((card) => (
                  <GlassButton
                    key={card.id}
                    label={card.name}
                    selected={card.isActive}
                    disabled={!canUsePowerCards || card.isActive}
                    onPress={() => onUsePowerCard(player.id, card.id)}
                    style={styles.powerCard}
                  />
                ))}
              </View>
            )}
          </Pressable>
        );
      })}

      {!!leader && leader.score >= SCORE_TO_WIN && (
        <Text style={styles.winner}>{t('game.scoreboard.winner', { player: leader.name })}</Text>
      )}
    </Glass>
  );
}

const styles = StyleSheet.create({
  board: { marginHorizontal: 18, marginBottom: 120, gap: 6 },
  header: { gap: 2, marginBottom: 4 },
  title: { color: theme.ink, fontSize: 20, fontWeight: '700' },
  mist: { color: theme.mist, fontSize: 13, lineHeight: 19 },
  banner: {
    color: theme.ink,
    fontSize: 15,
    lineHeight: 21,
    padding: 12,
    borderRadius: 14,
    backgroundColor: theme.well,
    overflow: 'hidden',
  },
  player: { gap: 8, paddingVertical: 12, borderTopWidth: 1, borderTopColor: theme.glass },
  pressed: { opacity: 0.7 },
  dimmed: { opacity: 0.55 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  position: { width: 22, color: theme.mist, fontSize: 18, fontWeight: '700', textAlign: 'center' },
  info: { flex: 1 },
  details: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14 },
  name: { color: theme.ink, fontSize: 18, fontWeight: '700' },
  score: { alignItems: 'flex-end' },
  scoreValue: { color: theme.ink, fontSize: 28, fontWeight: '700', fontVariant: ['tabular-nums'] },
  leader: { color: theme.lamp },
  track: { height: 6, borderRadius: 3, backgroundColor: theme.well, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    color: theme.ink,
    fontSize: 13,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 11,
    backgroundColor: theme.glassStrong,
    overflow: 'hidden',
  },
  powerCard: { flexGrow: 0, minHeight: 42, paddingVertical: 8 },
  winner: { color: theme.lamp, fontSize: 20, fontWeight: '700', textAlign: 'center', marginTop: 8 },
});
