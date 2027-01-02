import React from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Glass, GlassButton } from '@/components/ui/Glass';
import { useAnswerCountdown } from '@/hooks/useAnswerCountdown';
import { useRealtimeRoom } from '@/hooks/useRealtimeRoom';
import { formatAnswerTime } from '@/utils/answerTime';
import { generateRoute } from '@/utils/worldtourUtils';
import StreamingBackstagePanel from './StreamingBackstagePanel';
import StreamingBetsPanel from './StreamingBetsPanel';
import StreamingCityPanel from './StreamingCityPanel';
import StreamingPlayersPanel from './StreamingPlayersPanel';
import StreamingReactionResult from './StreamingReactionResult';
import type { StreamingAnswer, StreamingPlayer } from './types';
import { styles } from './styles';
import { useStreamingAction } from './useStreamingAction';

/** Lo que dura cada pantalla de B-SIDE en la tele (BSIDE_MS en la web). */
const TV_BSIDE_MS = 11000;

interface Props {
  roomCode: string;
  onExit: (finished: boolean) => void;
}

/** Mando del GM en Streaming. La partida se ve en la tele; aquí se lleva el ritmo. */
export default function StreamingControl({ roomCode, onExit }: Props) {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const realtime = useRealtimeRoom(true);
  const { busy, run } = useStreamingAction();

  const state = realtime.publicState;
  const round = state?.currentRound;
  const question = round?.question;
  const options: { id: string; text: string }[] = question?.options ?? [];
  const players: StreamingPlayer[] = state?.players ?? [];
  const gmPlayerId: string | null = state?.gmPlayerId ?? null;
  const answers: Record<string, unknown> = round?.answers ?? {};
  const pendingCard = state?.backstageCard;
  const pendingCity = state?.pendingCityDecision;
  const lastAnswer = realtime.lastAnswer;
  const secondsLeft = useAnswerCountdown(state?.answerTime);
  const bSide = state?.bSide?.round === state?.round ? state?.bSide : null;
  const bSideScreens = (bSide?.comebackId ? 1 : 0) + (bSide?.activatedIds?.length ? 1 : 0);

  const isFinished = state?.status === 'finished' || !!lastAnswer?.gameOver;
  const isPlaying = state?.status === 'playing' && !isFinished;
  const isWaiting = !isPlaying && !isFinished;
  const isBetting = round?.status === 'betting';
  const isResolved = !!lastAnswer?.roundResolved;
  const isAsking = isPlaying && !!question && !isBetting && !isResolved;
  const myAnswer = gmPlayerId ? answers[gmPlayerId] : null;
  // Una carta deja al GM fuera: no ve las respuestas, como cualquier otro jugador.
  const gmBlocked = !!players.find((p) => p.id === gmPlayerId)?.isFrozen;
  const canAnswer = players.filter((p) => !p.isFrozen);
  const pendingCount = players.filter((p) => !answers[p.id] && !p.isFrozen).length;

  const nameOf = (id?: string | null) => players.find((p) => p.id === id)?.name ?? '';
  const winner = nameOf(lastAnswer?.winnerId);
  const tiebreakIds: string[] | null = state?.tiebreak?.playerIds ?? null;
  const tiebreakText = tiebreakIds && t('streaming.tiebreak', { players: tiebreakIds.map(nameOf).join(', ') });
  // Llegan en orden de respuesta. En las rondas en voz alta no hay ninguna.
  const results: StreamingAnswer[] = (isResolved && lastAnswer?.answers) || [];
  const first = results.find((a) => a.playerId === lastAnswer?.winnerId);
  const mine = results.find((a) => a.playerId === gmPlayerId);
  const time = (ms: number) => formatAnswerTime(ms, i18n.language);
  const iWasLate = !!first && !!mine?.isCorrect && mine !== first;
  const alsoRight = first
    ? results
        .filter((a) => a.isCorrect && a !== first && a !== mine)
        .map((a) => t('streaming.later', { player: nameOf(a.playerId), time: time(a.atMs - first.atMs) }))
        .join(', ')
    : '';
  const solution = isResolved ? lastAnswer?.solution : null;
  const isTheSong = !solution?.answer || [solution.title, solution.artist].includes(solution.answer);
  const solutionText = solution?.title
    ? t(isTheSong ? 'streaming.solution' : 'streaming.solutionOther', {
        answer: solution.answer ?? '',
        title: solution.title,
        artist: solution.artist ?? '',
      })
    : null;

  // Cada jugador decide en su pantalla; el GM solo por sí mismo o por quien se desconectó.
  const gmActsFor = (playerId: string) =>
    !gmPlayerId || playerId === gmPlayerId || !players.find((p) => p.id === playerId)?.connected;

  const goToNextRound = () =>
    run(async () => {
      realtime.setLastAnswer(null);
      return realtime.emitGm('gm:next_round');
    });

  // Cierra la ronda sin abrir la siguiente: la tele tiene que contar qué pasó.
  // Si alguien ya había acertado, el servidor le da la ronda.
  const closeRound = () => run(() => realtime.emitGm('gm:resolve', { winnerId: null }));

  const playAgain = () =>
    run(() => realtime.playAgain(Object.fromEntries(players.map((p) => [p.id, generateRoute()]))));

  const answer = (optionId: string) => {
    const send = (playerId: string) => void run(() => realtime.sendAnswer({ optionId, playerId }));
    if (gmPlayerId) return send(gmPlayerId);
    Alert.alert(t('streaming.whoAnswered'), undefined, [
      ...canAnswer.map((p) => ({ text: p.name, onPress: () => send(p.id) })),
      { text: t('common.cancel'), style: 'cancel' as const },
    ]);
  };

  const confirmWinner = (player: StreamingPlayer) =>
    Alert.alert(t('streaming.confirmWinner', { player: player.name }), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('streaming.yesWinner'), onPress: () => void run(() => realtime.emitGm('gm:resolve', { winnerId: player.id })) },
    ]);

  const confirmRelease = (player: StreamingPlayer) =>
    Alert.alert(t('streaming.releaseTitle', { player: player.name }), t('streaming.releaseText'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('streaming.release'), onPress: () => void run(() => realtime.emitGm('gm:release_player', { playerId: player.id })) },
    ]);

  const renderStatus = () => {
    if (!state?.sessionId) {
      return (
        <Glass style={styles.panel}>
          <Text accessibilityLiveRegion='polite' style={styles.text}>
            {t(realtime.error ? 'streaming.connectError' : 'streaming.connecting')}
          </Text>
          {realtime.error && <GlassButton label={t('common.back')} onPress={() => onExit(false)} />}
        </Glass>
      );
    }
    if (isFinished) {
      const champion = [...players].sort((a, b) => b.score - a.score || (b.boardPosition ?? 0) - (a.boardPosition ?? 0))[0];
      return (
        <Glass style={styles.panel}>
          <View style={styles.tight}>
            <Text style={styles.mist}>{t('streaming.finished')}</Text>
            <Text style={styles.question}>{t('streaming.winner', { player: champion?.name ?? '' })}</Text>
          </View>
          <GlassButton primary label={t('streaming.playAgain')} disabled={busy} onPress={() => void playAgain()} />
          <GlassButton label={t('gameEnd.mainMenu')} disabled={busy} onPress={() => onExit(true)} />
        </Glass>
      );
    }
    if (!isPlaying) {
      return (
        <Glass style={styles.panel}>
          <View style={styles.tight}>
            <Text style={styles.title}>{t('streaming.lobbyTitle')}</Text>
            <Text style={styles.mist}>{t('streaming.lobbyText')}</Text>
          </View>
          <GlassButton
            primary
            label={t('streaming.startGame')}
            disabled={busy}
            onPress={() => void run(() => realtime.emitGm('gm:start_game'))}
          />
        </Glass>
      );
    }
    if (isBetting) {
      return (
        <StreamingBetsPanel
          roundNumber={round.roundNumber}
          players={players}
          bets={round.bets ?? {}}
          gmPlayerId={gmPlayerId}
          onStartRound={() => realtime.emitGm('gm:start_round')}
        />
      );
    }
    if (isAsking) return renderQuestion();
    return (
      <Glass style={styles.panel}>
        <Text accessibilityLiveRegion='polite' style={styles.title}>
          {!isResolved
            ? state.round > 0 ? t('streaming.roundOver', { n: state.round }) : t('streaming.firstRound')
            : iWasLate ? t('streaming.rightLate', { player: winner, time: time(mine.atMs - first.atMs) })
              : winner ? t('streaming.won', { player: winner }) : t('streaming.noWinner')}
        </Text>
        {solutionText && <Text style={winner ? styles.text : styles.question}>{solutionText}</Text>}
        {!!alsoRight && <Text style={styles.text}>{t('streaming.alsoRight', { players: alsoRight })}</Text>}
        {mine?.elapsedMs !== undefined && <Text style={styles.mist}>{t('streaming.yourTime', { time: time(mine.elapsedMs) })}</Text>}
        {tiebreakText && (
          <View style={styles.tight}>
            <Text style={styles.title}>{tiebreakText}</Text>
            <Text style={styles.text}>{t('streaming.tiebreakText')}</Text>
          </View>
        )}
        <GlassButton primary={!pendingCard && !pendingCity} label={t('streaming.nextRound')} disabled={busy} onPress={() => void goToNextRound()} />
      </Glass>
    );
  };

  const renderQuestion = () => (
    <Glass style={styles.panel}>
      <View style={styles.tight}>
        <Text style={styles.mist}>{tiebreakText ?? t('streaming.round', { n: round.roundNumber })}</Text>
        <Text style={styles.question}>{question.text}</Text>
      </View>

      {secondsLeft !== null && (
        <Text accessibilityRole='timer' style={styles.title}>{t('streaming.timeLeft', { n: secondsLeft })}</Text>
      )}

      {!!round.track?.audioUrl && (
        <GlassButton
          primary={options.length > 0}
          label={t('streaming.playSong')}
          disabled={busy}
          onPress={() => void run(() => realtime.emitGm('gm:play_audio'))}
        />
      )}

      {options.length > 0 ? (
        <>
          {gmBlocked ? (
            <>
              <Text style={styles.title}>{t('streaming.youAreOut')}</Text>
              {!tiebreakText && <Text style={styles.text}>{t('streaming.bets.blocked')}</Text>}
            </>
          ) : (
            <Text style={styles.mist}>
              {myAnswer ? t('streaming.answerSent') : t('streaming.yourAnswer')}
            </Text>
          )}
          {!myAnswer && !gmBlocked && options.map((option) => (
            <GlassButton
              key={option.id}
              label={`${option.id}. ${option.text}`}
              disabled={busy}
              onPress={() => answer(option.id)}
            />
          ))}
          <Text accessibilityLiveRegion='polite' style={styles.mist}>
            {pendingCount > 0 ? t('streaming.pending', { count: pendingCount }) : t('streaming.allAnswered')}
          </Text>
        </>
      ) : (
        <>
          <Text style={styles.text}>{t('streaming.outLoud')}</Text>
          <View style={styles.row}>
            {canAnswer.map((p) => (
              <GlassButton key={p.id} label={p.name} disabled={busy} onPress={() => confirmWinner(p)} />
            ))}
          </View>
          <GlassButton
            label={t('streaming.nobody')}
            disabled={busy}
            onPress={() => void closeRound()}
          />
        </>
      )}
      {options.length > 0 && (
        <GlassButton
          label={t('streaming.showAnswer')}
          disabled={busy}
          onPress={() => void closeRound()}
        />
      )}
    </Glass>
  );

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[local.content, { paddingTop: insets.top + 20 }]}
    >
      <View style={local.header}>
        <Text accessibilityRole='header' style={styles.question}>
          {t('streaming.room', { code: realtime.roomCode ?? roomCode })}
        </Text>
        <Text style={styles.mist}>
          {t(realtime.connected ? 'streaming.online' : state ? 'streaming.reconnecting' : 'streaming.offline')}
        </Text>
      </View>

      {isPlaying && state?.lastReaction && (
        <StreamingReactionResult event={state.lastReaction} players={players} />
      )}
      {isPlaying && pendingCard && (
        <StreamingBackstagePanel
          key={`${pendingCard.playerId}-${pendingCard.position}`}
          card={pendingCard}
          players={players}
          canAct={gmActsFor(pendingCard.playerId)}
          extraWaitMs={bSideScreens * TV_BSIDE_MS}
        />
      )}
      {isPlaying && pendingCity && (
        <StreamingCityPanel
          decision={pendingCity}
          player={players.find((p) => p.id === pendingCity.playerId)}
          hypeMax={state?.hype?.max ?? 0}
          canAct={gmActsFor(pendingCity.playerId)}
        />
      )}

      {renderStatus()}

      {players.length > 0 && (
        <StreamingPlayersPanel
          // Antes de empezar interesa ver quién ha entrado; durante la partida, no estorbar.
          key={isWaiting ? 'waiting' : 'playing'}
          startsOpen={isWaiting}
          players={players}
          seats={realtime.presence?.players ?? []}
          canRelease={(playerId) => !isFinished && playerId !== gmPlayerId}
          disabled={busy}
          onRelease={confirmRelease}
        />
      )}
    </ScrollView>
  );
}

const local = StyleSheet.create({
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 60, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
});
