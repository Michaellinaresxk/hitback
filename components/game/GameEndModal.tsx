import React, { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Glass, GlassButton, Scene } from '@/components/ui/Glass';
import Vinyl from '@/components/ui/Vinyl';
import { AWARD_EMOJI, FALLBACK_AWARD_ID } from '@/constants/awards';
import { theme } from '@/constants/theme';
import { Player } from '@/store/types/gameStoreTypes';
import { formatTime } from '@/utils/timeFormatter';

const comparePlayersByTourResult = (left: Player, right: Player) =>
  right.score - left.score || right.boardPosition - left.boardPosition;

interface GameAward {
  playerId: string;
  awardId: string;
}

interface GameEndModalProps {
  visible: boolean;
  players: Player[];
  awards?: GameAward[];
  gameTimeElapsed: number;
  totalRounds: number;
  onNewGame: () => void;
  onBackToMenu: () => void;
}

const INITIAL_TOKENS = 3;
const FAST_WIN_SECONDS = 600;
const VIEWS = ['winner', 'stats', 'achievements'] as const;

const topBy = (players: Player[], value: (player: Player) => number) =>
  players.reduce((max, player) => (value(player) > value(max) ? player : max));

const tokensOf = (player: Player) => player.availableTokens?.length ?? 0;
const cardsOf = (player: Player) => player.powerCards?.length || 0;

export default function GameEndModal({
  visible,
  players,
  awards = [],
  gameTimeElapsed,
  totalRounds,
  onNewGame,
  onBackToMenu,
}: GameEndModalProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [view, setView] = useState<(typeof VIEWS)[number]>('winner');

  if (!visible || players.length === 0) return null;

  const ranking = [...players].sort(comparePlayersByTourResult);
  const winner = ranking[0];
  const highestScore = Math.max(...players.map((player) => player.score));
  const tokenKing = topBy(players, tokensOf);
  const powerMaster = topBy(players, cardsOf);

  const summary = [
    [t('gameEnd.summary.duration'), formatTime(gameTimeElapsed)],
    [t('gameEnd.summary.rounds'), totalRounds],
    [t('gameEnd.summary.players'), players.length],
  ];
  const metrics = [
    [t('gameEnd.tokensSpent'), players.reduce((sum, player) => sum + INITIAL_TOKENS - tokensOf(player), 0)],
    [t('gameEnd.pointsPerRound'), totalRounds > 0 ? Math.round((highestScore / totalRounds) * 10) / 10 : 0],
  ];
  const mvps = [
    [t('gameEnd.tokenKing'), tokenKing.name, t('game.tokens_count', { count: tokensOf(tokenKing) })],
    ...(cardsOf(powerMaster) > 0
      ? [[t('gameEnd.powerMaster'), powerMaster.name, t('gameEnd.powerCardsCount', { count: cardsOf(powerMaster) })]]
      : []),
    [t('gameEnd.highestScore'), winner.name, t('gameEnd.winnerScore', { score: highestScore })],
  ];
  const achievements = [
    ['firstWin', true],
    ['speedDemon', gameTimeElapsed < FAST_WIN_SECONDS],
    ['perfectGame', players.some((player) => player.score >= 15 && tokensOf(player) >= INITIAL_TOKENS)],
    ['domination', highestScore >= 20],
    ['tokenMaster', tokensOf(tokenKing) >= INITIAL_TOKENS],
    // Con las Power Cards apagadas nadie puede conseguirlo.
    ...(cardsOf(powerMaster) > 0 ? [['powerCollector', cardsOf(powerMaster) >= 5] as const] : []),
  ] as const;

  const renderFigures = (figures: (string | number)[][]) => (
    <View style={styles.figures}>
      {figures.map(([label, value]) => (
        <View key={label} style={styles.figure}>
          <Text style={styles.figureValue}>{value}</Text>
          <Text style={styles.mist}>{label}</Text>
        </View>
      ))}
    </View>
  );

  const renderWinner = () => (
    <Glass style={styles.winner}>
      <Vinyl size={220} playing />
      <Text style={styles.mist}>{t('gameEnd.winnerTitle')}</Text>
      <Text style={styles.winnerName}>{winner.name}</Text>
      <Text style={styles.name}>{t('gameEnd.winnerScore', { score: winner.score })}</Text>
      {renderFigures(summary)}
    </Glass>
  );

  const renderStats = () => (
    <>
      <Glass style={styles.section}>
        <Text style={styles.title}>{t('gameEnd.finalRanking')}</Text>
        {ranking.map((player, index) => (
          <View key={player.id} style={styles.row}>
            <Text style={styles.position}>{index + 1}</Text>
            <View style={styles.rowText}>
              <Text style={styles.name}>{player.name}</Text>
              <Text style={styles.mist}>
                {t('gameEnd.correctAnswersCount', { count: player.correctAnswers || 0 })}
              </Text>
            </View>
            <Text style={[styles.figureValue, index === 0 && styles.lamp]}>{player.score}</Text>
          </View>
        ))}
      </Glass>
      <Glass style={styles.section}>
        <Text style={styles.title}>{t('gameEnd.mvpAwards')}</Text>
        {mvps.map(([label, name, value]) => (
          <View key={label} style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.mist}>{label}</Text>
              <Text style={styles.name}>{name}</Text>
            </View>
            <Text style={styles.mist}>{value}</Text>
          </View>
        ))}
        {renderFigures(metrics)}
      </Glass>
      {awards.length > 0 && (
        <Glass style={styles.section}>
          <Text style={styles.title}>{t('awards.sectionTitle')}</Text>
          {ranking.map((player) => {
            const rawId = awards.find((award) => award.playerId === player.id)?.awardId ?? '';
            const id = AWARD_EMOJI[rawId] ? rawId : FALLBACK_AWARD_ID;
            return (
              <View key={player.id} style={styles.award}>
                <Text style={styles.awardEmoji}>{AWARD_EMOJI[id]}</Text>
                <Text style={styles.mist}>{player.name}</Text>
                <Text style={styles.title}>{t(`awards.${id}.title`)}</Text>
                <Text style={[styles.mist, styles.quote]}>{t(`awards.${id}.quote`)}</Text>
              </View>
            );
          })}
        </Glass>
      )}
    </>
  );

  const renderAchievements = () => (
    <Glass style={styles.section}>
      <Text style={styles.title}>{t('gameEnd.achievementsTitle')}</Text>
      {achievements.map(([id, unlocked]) => (
        <View key={id} style={!unlocked && styles.locked}>
          <Text style={styles.name}>{t(`gameEnd.achievement.${id}.name`)}</Text>
          <Text style={styles.mist}>{t(`gameEnd.achievement.${id}.description`)}</Text>
        </View>
      ))}
    </Glass>
  );

  return (
    <Modal visible animationType='slide' presentationStyle='fullScreen' onRequestClose={onBackToMenu}>
      <View style={[styles.screen, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 14 }]}>
        <Scene />
        <View style={styles.tabs}>
          {VIEWS.map((id) => (
            <GlassButton
              key={id}
              label={t(`gameEnd.tabs.${id}`)}
              selected={view === id}
              onPress={() => setView(id)}
              style={styles.tab}
            />
          ))}
        </View>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {view === 'winner' && renderWinner()}
          {view === 'stats' && renderStats()}
          {view === 'achievements' && renderAchievements()}
        </ScrollView>
        <View style={styles.actions}>
          <GlassButton primary label={t('gameEnd.newGame')} onPress={onNewGame} style={styles.action} />
          <GlassButton label={t('gameEnd.mainMenu')} onPress={onBackToMenu} style={styles.action} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 18, gap: 14 },
  tabs: { flexDirection: 'row', gap: 8 },
  tab: { flex: 1, paddingHorizontal: 4 },
  scroll: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', gap: 14, paddingBottom: 10 },
  winner: { alignItems: 'center', gap: 4, paddingVertical: 24 },
  winnerName: { color: theme.ink, fontSize: 38, fontWeight: '700', textAlign: 'center' },
  section: { gap: 14 },
  title: { color: theme.ink, fontSize: 20, fontWeight: '700' },
  name: { color: theme.ink, fontSize: 17, fontWeight: '700' },
  mist: { color: theme.mist, fontSize: 14, lineHeight: 20 },
  lamp: { color: theme.lamp },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowText: { flexShrink: 1, flexGrow: 1 },
  award: { alignItems: 'center', gap: 2, paddingVertical: 8 },
  awardEmoji: { fontSize: 56, lineHeight: 68 },
  quote: { textAlign: 'center' },
  position: { width: 22, color: theme.mist, fontSize: 18, fontWeight: '700', textAlign: 'center' },
  figures: { flexDirection: 'row', justifyContent: 'space-around', alignSelf: 'stretch', marginTop: 14 },
  figure: { alignItems: 'center' },
  figureValue: { color: theme.ink, fontSize: 24, fontWeight: '700', fontVariant: ['tabular-nums'] },
  locked: { opacity: 0.45 },
  actions: { flexDirection: 'row', gap: 10 },
  action: { flex: 1 },
});
