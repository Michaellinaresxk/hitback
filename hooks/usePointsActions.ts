import { useState, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useVisitedCities } from '@/hooks/useVisitedCities';
import type { GameFlow } from '@/hooks/useGameFlow';
import type { Player } from '@/store/types/gameStoreTypes';
import type { ComboActivationData } from '@/hooks/useComboFlow';
import { soundEffects } from '@/services/SoundEffectsService';
import { getBackendPlayerId } from '@/utils/game/gameHelpers';
import { useGameStore } from '@/store/gameStore';
import { BoardTile } from '@/types/worldTour.types';
import { TourLandingEvent } from '@/components/modal/TourLandingModal';
import { getActForPosition } from '@/utils/worldtourUtils';
import { gameSessionService } from '@/services/GameSessionService';
import type { ScoreModifiers } from '@/services/GameSessionService';
import type { BackstageCard } from '@/types/backstage.types';

interface BSideNotification {
  visible: boolean;
  playerNames: string[];
}

interface UsePointsActionsParams {
  flowState: GameFlow;
  players: Player[];
  playerIdMap: Record<string, string>;
  advancePlayerBoard: (playerId: string) => BoardTile | null;
  revealAnswer: (
    winnerId: string | null,
    scoreModifiers?: ScoreModifiers,
  ) => Promise<any>;
  awardAllianceBonus?: (winnerId: string, pts: number) => void;
  applyFeaturingBonus?: (partnerId: string, pts: number) => void;
  applyBSideBonus?: (winnerId: string) => boolean;
  updateLossStreaks?: (winnerId: string | null) => string[];
  clearFeaturing: () => void;
  clearBets: () => void;
  featuringPlayerId: string | null;
  featuringTargetId: string | null;
  advanceToNextTurn: () => void;
  activateCombo: (data: ComboActivationData) => void;
  onBackstageReady?: (card: BackstageCard) => void;
  showSuccess: (title: string, message: string) => void;
  showError: (title: string, message: string) => void;
  showInfo: (title: string, message: string) => void;
  showWarning: (title: string, message: string) => void;
}

/**
 * Gestiona la lógica de puntuación:
 * - Otorgar puntos (con Alliance, Featuring, B-SIDE, Combo y Game Over)
 * - Respuesta incorrecta (con pérdida de tokens y B-SIDE)
 * - Notificación de B-SIDE cuando un jugador alcanza el umbral de racha perdedora
 */
export function usePointsActions({
  flowState,
  players,
  playerIdMap,
  revealAnswer,
  advancePlayerBoard,
  awardAllianceBonus,
  applyFeaturingBonus,
  applyBSideBonus,
  updateLossStreaks,
  clearFeaturing,
  clearBets,
  featuringPlayerId,
  featuringTargetId,
  advanceToNextTurn,
  activateCombo,
  onBackstageReady,
  showSuccess,
  showError,
  showInfo,
  showWarning,
}: UsePointsActionsParams) {
  const { t } = useTranslation();
  const [showPointsModal, setShowPointsModal] = useState(false);
  const [bSideNotification, setBSideNotification] =
    useState<BSideNotification | null>(null);
  /** Puntos ganados en la última ronda — usado por COPYRIGHTS para calcular la deducción. */
  const lastAwardedPointsRef = useRef<number>(0);
  /** Guard: evita que dos taps simultáneos lancen dos revealAnswer en paralelo. */
  const isAwardingRef = useRef(false);
  const candidateAdmittedRef = useRef(false);
  const [landingEvent, setLandingEvent] = useState<TourLandingEvent | null>(
    null,
  );

  const reconcileCanonicalScores = useCallback(async (): Promise<boolean> => {
    try {
      const { session } = await gameSessionService.getStatus();
      useGameStore.getState().syncPlayersFromBackend(session.players);
      return true;
    } catch (error) {
      console.error('❌ Could not reconcile canonical scores:', error);
      showError('Error', 'No se pudo sincronizar el estado con el servidor.');
      return false;
    }
  }, [showError]);

  const handleWrongAnswer = useCallback(async () => {
    soundEffects.playWrong();
    const result = await revealAnswer(null);

    if (!result) {
      await reconcileCanonicalScores();
      showError('Error', 'No se pudo guardar el resultado de la ronda. Inténtalo de nuevo.');
      return;
    }

    showInfo(
      'Nadie Acertó',
      `La respuesta era: ${result.correctAnswer}\n"${result.trackInfo.title}" - ${result.trackInfo.artist}`,
    );

    const playersWithBets = players.filter(
      (p) => p.currentBet && p.currentBet > 0,
    );
    if (playersWithBets.length > 0) {
      const totalLost = playersWithBets.reduce(
        (sum, p) => sum + (p.currentBet || 0),
        0,
      );
      showWarning('Tokens Perdidos', `${totalLost} tokens perdidos`);
    }

    // B-SIDE: server is canonical
    if (Array.isArray(result.bSideActivatedPlayerIds) && result.bSideActivatedPlayerIds.length > 0) {
      const names = result.bSideActivatedPlayerIds
        .map((bid: string) => players.find((p) => getBackendPlayerId(p.id, players, playerIdMap) === bid)?.name)
        .filter((name: any): name is string => !!name);
      if (names.length > 0) setBSideNotification({ visible: true, playerNames: names });
    }

    clearFeaturing();
    clearBets();
    setShowPointsModal(false);

    setTimeout(() => advanceToNextTurn(), 2000);
  }, [
    revealAnswer,
    players,
    clearFeaturing,
    clearBets,
    showInfo,
    showWarning,
    advanceToNextTurn,
    updateLossStreaks,
    reconcileCanonicalScores,
    showError,
  ]);

  const handleAwardPoints = useCallback(
    async (playerId: string) => {
      if (!flowState.currentRound) return;
      // Guard: prevent double-tap from launching two parallel revealAnswer calls
      if (isAwardingRef.current) return;
      isAwardingRef.current = true;

      const player = players.find((p) => p.id === playerId);
      if (!player) {
        isAwardingRef.current = false;
        return;
      }

      // Close modal immediately — before the async call — so the GM can't
      // tap a second player while the backend round is being revealed.
      setShowPointsModal(false);

      try {
        soundEffects.playCorrect();
        const backendPlayerId = getBackendPlayerId(
          playerId,
          players,
          playerIdMap,
        );
        const scoreModifiers: ScoreModifiers = {};
        const alliance = useGameStore.getState().getPlayerAlliance(playerId);
        if (alliance) {
          const partnerId =
            alliance.player1Id === playerId
              ? alliance.player2Id
              : alliance.player1Id;
          scoreModifiers.alliancePartnerId = getBackendPlayerId(
            partnerId,
            players,
            playerIdMap,
          );
        }
        if (
          featuringPlayerId &&
          featuringTargetId &&
          (playerId === featuringPlayerId || playerId === featuringTargetId)
        ) {
          const partnerId =
            playerId === featuringPlayerId
              ? featuringTargetId
              : featuringPlayerId;
          scoreModifiers.featuringPartnerId = getBackendPlayerId(
            partnerId,
            players,
            playerIdMap,
          );
        }
        if (player.bSideActive) {
          scoreModifiers.bSidePlayerId = backendPlayerId;
        }

        const result = await revealAnswer(backendPlayerId, scoreModifiers);

        if (result) {
          const pts = result.pointsAwarded as number;
          lastAwardedPointsRef.current = pts;

          showSuccess(
            '🎉 ¡Correcto!',
            `${player.name} gana ${pts} pts\n"${result.trackInfo.title}" - ${result.trackInfo.artist}`,
          );

          // Near-win warning: 1 point away from target
          if (result.isCandidate && !candidateAdmittedRef.current) {
            const candidateName = result.candidatePlayerName || player.name;
            showWarning(
              '⚠️ ¡Casi una leyenda!',
              `${candidateName} está a 1 punto de ganar. ¡La próxima puede coronarlo como leyenda!`,
            );
            candidateAdmittedRef.current = true;
          }

          // Server is canonical for alliance/featuring/bside/streaks.
          if (Array.isArray(result.players)) {
            useGameStore.getState().syncPlayersFromBackend(result.players);
          }

          if (result.scoreModifiers?.some((m: any) => m.type === 'FEATURING')) {
            const partner = result.scoreModifiers.find((m: any) => m.type === 'FEATURING');
            const partnerName = players.find((p) => getBackendPlayerId(p.id, players, playerIdMap) === partner?.playerId)?.name;
            showSuccess('🎤 ¡Featuring!', `${partnerName ?? 'Partner'} también recibe puntos`);
            clearFeaturing();
          }
          if (result.scoreModifiers?.some((m: any) => m.type === 'RECORD_DEAL')) {
            const deals = result.scoreModifiers.filter((m: any) => m.type === 'RECORD_DEAL');
            deals.forEach((deal: any) => {
              const ownerName = players.find((p) => getBackendPlayerId(p.id, players, playerIdMap) === deal?.playerId)?.name;
              showSuccess('✍️ Record Deal', `${ownerName ?? 'Manager'} recibe +${deal.points} por su artista firmado`);
            });
          }
          if (result.scoreModifiers?.some((m: any) => m.type === 'B_SIDE')) {
            showSuccess('🎶 ¡B-SIDE!', `${player.name} recupera con +1 bonus`);
          }
          if (Array.isArray(result.bSideActivatedPlayerIds) && result.bSideActivatedPlayerIds.length > 0) {
            const names = result.bSideActivatedPlayerIds
              .map((bid: string) => players.find((p) => getBackendPlayerId(p.id, players, playerIdMap) === bid)?.name)
              .filter((name: any): name is string => !!name);
            if (names.length > 0) setBSideNotification({ visible: true, playerNames: names });
          }

          if (Array.isArray(result.hypeCooled) && result.hypeCooled.length > 0) {
            const names = result.hypeCooled
              .map((bid: string) => players.find((p) => getBackendPlayerId(p.id, players, playerIdMap) === bid)?.name)
              .filter((name: any): name is string => !!name);
            names.forEach((name: string) => {
              showInfo('🧊 Hype', t('hype.cooled', { player: name, defaultValue: `${name}'s Hype cooled off` }));
            });
          }

          // Warn when a player has only 1 round left to use hype.
          const playersAfter = Array.isArray(result.players) ? result.players : [];
          playersAfter.forEach((bp: any) => {
            if ((bp?.hype ?? 0) > 0 && bp?.hypeRoundsLeft === 1) {
              const local = players.find((p) => getBackendPlayerId(p.id, players, playerIdMap) === bp.id);
              if (local) {
                showWarning('🔥 Hype', t('hype.coolingWarning', { player: local.name, defaultValue: `${local.name} has 1 round left to release their album` }));
              }
            }
          });

          // 5️⃣ World Tour: always advance the correct player's board tile
          const tile = advancePlayerBoard(playerId);
          if (Array.isArray(result.players)) {
            useGameStore.getState().syncPlayersFromBackend(result.players);
          }

          // Use server-authoritative position for the landing event (backend is canonical).
          const backendPlayerId = getBackendPlayerId(playerId, players, playerIdMap);
          const backendPlayer = Array.isArray(result.players)
            ? result.players.find((bp: any) => bp?.id === backendPlayerId)
            : null;
          const serverPosition =
            (typeof backendPlayer?.boardPosition === 'number' ? backendPlayer.boardPosition : null) ??
            (typeof result.cityDecision?.position === 'number' ? result.cityDecision.position : null) ??
            tile?.position;
          const route = useGameStore.getState().worldTourRoutes?.[playerId];
          const landingTile =
            route && typeof serverPosition === 'number' ? (route[serverPosition] ?? tile) : tile;

          const backstageCard = (result.backstage ?? null) as BackstageCard | null;
          if (backstageCard) {
            useGameStore.getState().setPendingBackstageCard(backstageCard);
          }

          // 6️⃣ Game over takes precedence over combo/scanner UI.
          if (result.gameOver && result.gameWinner) {
            if (backstageCard) {
              useGameStore.getState().setPendingBackstageCard(null);
            }
            useGameStore.getState().setPendingCityDecision(null);
            // Determinar mensaje final basado en si fue candidato o leyenda
            let finalMessage = '';
            if (result.isCandidate && !candidateAdmittedRef.current) {
              finalMessage = `🌟 ¡Has sido admitido al Hall of Fame Musical!\n\nFelicidades ${player.name} por alcanzar la cúspide. Tu trayectoria y ${player.score} puntos te han consolidado como una leyenda del rock.`;
            } else {
              finalMessage = `🏆 ${player.name} ¡ES UNA LEYNA MUSICAL!\n\nGracias a tus fans y tu trayectoria. Has acumulado ${player.score} puntos, una verdadera hazaña musical.`;
            }
            
            setTimeout(async () => {
              await useGameStore.getState().endGame().catch((error) => {
                console.error('Could not finalize the World Tour:', error);
                showError(
                  'Error',
                  error instanceof Error
                    ? error.message
                    : 'No se pudo finalizar el tour.',
                );
              });
              
              showSuccess('🏆 ¡Juego Finalizado!', finalMessage);
            }, 1500);
            return;
          }

          // Persist city decision in store (source of truth for modal/restore).
          if (result.cityDecision) {
            useGameStore.getState().setPendingCityDecision(result.cityDecision);
          } else {
            useGameStore.getState().setPendingCityDecision(null);
          }

          // Prepare landing event (even when combo happens). The UI hides it during combo.
          let pendingLanding: TourLandingEvent | null = null;
          if (landingTile) {
            const previousAct = getActForPosition(landingTile.position - 1);
            const currentAct = getActForPosition(landingTile.position);
            const isActTransition =
              currentAct !== previousAct && currentAct !== 'start';
            pendingLanding = {
              tile: landingTile,
              playerId,
              playerName: player.name,
              isActTransition,
              newActId:
                isActTransition && currentAct !== 'finish'
                  ? currentAct
                  : undefined,
            };
          }

          // 7️⃣ Combo flow — board already advanced, combo takes UI control.
          // Landing/backstage come after combo closes (modal hidden while combo active).
          if (result.comboStatus) {
            if (pendingLanding) setLandingEvent(pendingLanding);
            activateCombo({
              playerId,
              playerName: player.name,
              comboName: result.comboStatus.type.replace('_', ' '),
              comboEmoji: '🔥',
              comboDescription: result.comboStatus.message,
              cardAwarded: result.comboStatus.cardAwarded,
            });
            return;
          }

          // 8️⃣ Normal flow: show landing modal or go to next turn
          if (pendingLanding) {
            setLandingEvent(pendingLanding);
          } else {
            // Fallback: no route active, go to next turn directly
            setTimeout(() => {
              const pending = useGameStore.getState().pendingBackstageCard;
              if (pending) onBackstageReady?.(pending);
              else advanceToNextTurn();
            }, 2000);
          }
        } else {
          await reconcileCanonicalScores();
          showError('Error', 'No se pudo guardar el resultado de la ronda. Inténtalo de nuevo.');
        }
      } catch (error) {
        console.error('❌ Failed to award points:', error);
        await reconcileCanonicalScores();
        showError(
          'Error',
          error instanceof Error
            ? error.message
            : 'No se pudo guardar el resultado de la ronda.',
        );
      } finally {
        isAwardingRef.current = false;
      }
    },
    [
      flowState.currentRound,
      players,
      playerIdMap,
      advancePlayerBoard,
      revealAnswer,
      showSuccess,
      advanceToNextTurn,
      awardAllianceBonus,
      applyFeaturingBonus,
      applyBSideBonus,
      updateLossStreaks,
      featuringPlayerId,
      featuringTargetId,
      clearFeaturing,
      activateCombo,
      reconcileCanonicalScores,
      showError,
      onBackstageReady,
    ],
  );

  return {
    showPointsModal,
    setShowPointsModal,
    bSideNotification,
    setBSideNotification,
    lastAwardedPointsRef,
    landingEvent,
    setLandingEvent,
    handleAwardPoints,
    handleWrongAnswer,
  };
}
