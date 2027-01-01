import { useState, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { GameFlow } from '@/hooks/useGameFlow';
import type { Player } from '@/store/types/gameStoreTypes';
import { getBackendPlayerId } from '@/utils/game/gameHelpers';

interface UseBettingActionsParams {
  players: Player[];
  playerIdMap: Record<string, string>;
  flowState: GameFlow;
  placeBetStore: (playerId: string, tokenValue: number) => void;
  placeBetBackend: (playerId: string, tokenValue: number) => Promise<{ success: boolean }>;
  skipBetting: () => void;
  showSuccess: (title: string, message: string) => void;
  showError: (title: string, message: string) => void;
  showInfo: (title: string, message: string) => void;
}

/**
 * Gestiona toda la lógica de apuestas:
 * visibilidad del modal, validación de tokens y comunicación con el backend.
 */
export function useBettingActions({
  players,
  playerIdMap,
  flowState,
  placeBetStore,
  placeBetBackend,
  skipBetting,
  showSuccess,
  showError,
  showInfo,
}: UseBettingActionsParams) {
  const { t } = useTranslation();
  const [showBettingModal, setShowBettingModal] = useState(false);
  const submittingPlayersRef = useRef<Set<string>>(new Set());

  const handleStartBetting = useCallback(() => {
    if (!flowState.currentRound || flowState.currentRound.number === 1) return;
    setShowBettingModal(true);
  }, [flowState.currentRound]);

  const handlePlaceBet = useCallback(
    async (playerId: string, tokenValue: number) => {
      if (submittingPlayersRef.current.has(playerId)) return;

      const player = players.find((p) => p.id === playerId);

      if (!player) {
        showError(t('common.error'), t('common.tryAgain'));
        return;
      }
      if (player.currentBet > 0) {
        showInfo(t('game.betting.title'), t('gameScreen.alreadyBet', { player: player.name }));
        return;
      }
      if (!player.availableTokens.includes(tokenValue)) {
        showInfo(t('game.betting.title'), t('gameScreen.tokenUsed'));
        return;
      }

      submittingPlayersRef.current.add(playerId);
      try {
        const backendPlayerId = getBackendPlayerId(playerId, players, playerIdMap);
        let result: { success: boolean };
        try {
          result = await placeBetBackend(backendPlayerId, tokenValue);
        } catch {
          showError(t('common.error'), t('common.tryAgain'));
          return;
        }

        if (result.success) {
          placeBetStore(playerId, tokenValue);
          showSuccess(t('gameScreen.betPlacedTitle'), t('gameScreen.betPlaced', { player: player.name, amount: tokenValue }));
        } else {
          showError(t('common.error'), t('common.tryAgain'));
        }
      } finally {
        submittingPlayersRef.current.delete(playerId);
      }
    },
    [players, playerIdMap, placeBetStore, placeBetBackend, showSuccess, showError, showInfo, t],
  );

  const handleConfirmBets = useCallback(() => {
    const playersWithBets = players.filter((p) => p.currentBet > 0);
    if (playersWithBets.length === 0) {
      showInfo(t('gameScreen.noBetsTitle'), t('gameScreen.noBets'));
    }
    setShowBettingModal(false);
    skipBetting();
  }, [players, showInfo, skipBetting, t]);

  const handleSkipBetting = useCallback(() => {
    skipBetting();
    setShowBettingModal(false);
  }, [skipBetting]);

  return {
    showBettingModal,
    setShowBettingModal,
    handleStartBetting,
    handlePlaceBet,
    handleConfirmBets,
    handleSkipBetting,
  };
}
