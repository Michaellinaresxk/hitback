import { useState, useCallback, MutableRefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { gameSessionService } from '@/services/GameSessionService';
import { getBackendPlayerId } from '@/utils/game/gameHelpers';
import type { Player } from '@/store/types/gameStoreTypes';

export interface ComboCardAwarded {
  id: string;
  type: string;
  name: string;
  description: string;
  emoji: string;
  usageLimit: number;
  effectOnDraw: { scoreChange?: number } | null;
}

export interface ComboFlowState {
  isActive: boolean;
  showNotification: boolean;
  showScanner: boolean;
  showReward: boolean;
  playerId: string | null;
  playerName: string;
  comboName: string;
  comboEmoji: string;
  comboDescription: string;
  cardAwarded: ComboCardAwarded | null;
}

export interface ComboActivationData {
  playerId: string;
  playerName: string;
  comboName: string;
  comboEmoji: string;
  comboDescription: string;
  cardAwarded?: ComboCardAwarded | null;
}

const INITIAL_COMBO_STATE: ComboFlowState = {
  isActive: false,
  showNotification: false,
  showScanner: false,
  showReward: false,
  playerId: null,
  playerName: '',
  comboName: '',
  comboEmoji: '',
  comboDescription: '',
  cardAwarded: null,
};

interface UseComboFlowParams {
  playMode: 'physical' | 'digital';
  players: Player[];
  playerIdMap: Record<string, string>;
  addPowerCard: (playerId: string, powerCard: any) => void;
  showSuccess: (title: string, message: string) => void;
  showError: (title: string, message: string) => void;
  advanceToNextTurn: () => void;
  resetProcessingRefs: () => void;
  isPowerCardProcessingRef: MutableRefObject<boolean>;
  /** Aplica el efecto inmediato de cartas como LABEL FEE (-1 pt al que la toma) */
  applyImmediateCardEffect: (
    playerId: string,
    scoreChange: number,
  ) => void | Promise<void>;
}

/**
 * Gestiona el flujo completo de combo:
 * notificación → escáner de power card → avance de turno.
 * La progresión depende explícitamente del Game Master; no hay timeout
 * automático que cierre el escáner o avance la ronda.
 */
export function useComboFlow({
  playMode,
  players,
  playerIdMap,
  addPowerCard,
  showSuccess,
  showError,
  advanceToNextTurn,
  resetProcessingRefs,
  isPowerCardProcessingRef,
  applyImmediateCardEffect,
}: UseComboFlowParams) {
  const { t } = useTranslation();
  const [comboFlowState, setComboFlowState] = useState<ComboFlowState>(INITIAL_COMBO_STATE);

  /** Activa el flujo de combo tras una respuesta correcta con streak. */
  const activateCombo = useCallback(
    (data: ComboActivationData) => {
      resetProcessingRefs();
      setComboFlowState({
        isActive: true,
        showNotification: true,
        showScanner: false,
        showReward: false,
        playerId: data.playerId,
        playerName: data.playerName,
        comboName: data.comboName,
        comboEmoji: data.comboEmoji,
        comboDescription: data.comboDescription,
        cardAwarded: data.cardAwarded ?? null,
      });
    },
    [resetProcessingRefs],
  );

  /**
   * El jugador cierra la notificación:
   * - Vinilo → abre el escáner QR (flujo histórico).
   * - Streaming → abre el modal de la carta obtenida (sin cámara).
   */
  const handleComboNotificationClose = useCallback(() => {
    isPowerCardProcessingRef.current = false;
    const showReward = playMode === 'digital';
    console.log(
      showReward
        ? '✅ Combo notification closed, opening reward modal'
        : '✅ Combo notification closed, opening scanner',
    );
    setComboFlowState((prev) => ({
      ...prev,
      showNotification: false,
      showScanner: !showReward,
      showReward,
    }));
  }, [isPowerCardProcessingRef, playMode]);

  /** El jugador escanea el QR de la power card. */
  const handlePowerCardScanned = useCallback(
    async (qrCode: string) => {
      console.log('🔥 handlePowerCardScanned called with:', qrCode);

      if (isPowerCardProcessingRef.current) {
        console.log('⏳ Already processing power card, ignoring');
        return;
      }
      isPowerCardProcessingRef.current = true;

      const { playerId: playerIdForScan, playerName: playerNameForScan } = comboFlowState;
      setComboFlowState(INITIAL_COMBO_STATE);

      if (!playerIdForScan) {
        console.error('❌ No player ID for scan');
        showError(t('common.error'), t('common.tryAgain'));
        isPowerCardProcessingRef.current = false;
        setTimeout(() => advanceToNextTurn(), 200);
        return;
      }

      const player = players.find((p) => p.id === playerIdForScan);
      if (!player) {
        console.error('❌ Player not found');
        showError(t('common.error'), t('common.tryAgain'));
        isPowerCardProcessingRef.current = false;
        setTimeout(() => advanceToNextTurn(), 200);
        return;
      }

      try {
        console.log(`🔍 Scanning power card QR: ${qrCode} for player ${playerIdForScan}`);
        const backendPlayerId = getBackendPlayerId(playerIdForScan, players, playerIdMap);
        const result = await gameSessionService.scanPowerCard(qrCode, backendPlayerId);

        if (result.success) {
          console.log(`✅ Power card scanned: ${result.data.cardName} (type: ${result.data.cardType})`);

          if (result.data.effectOnDraw) {
            // Carta con efecto inmediato (ej: LABEL FEE) — no va al inventario
            const { scoreChange } = result.data.effectOnDraw;
            if (scoreChange && scoreChange !== 0) {
              await applyImmediateCardEffect(playerIdForScan, scoreChange);
            }
            showError(
              result.data.cardName,
              `${playerNameForScan}: ${result.data.description}`,
            );
          } else {
            // Carta normal — va al inventario del jugador
            addPowerCard(playerIdForScan, {
              id: result.data.cardId,
              name: result.data.cardName,
              emoji: result.data.emoji,
              type: result.data.cardType,
              description: result.data.description,
              currentUses: 0,
              usageLimit: result.data.usageLimit,
              isActive: false,
            });
            showSuccess(
              t('gameScreen.cardWonTitle'),
              t('gameScreen.cardWon', { player: playerNameForScan, card: result.data.cardName }),
            );
          }
        } else {
          showError(t('common.error'), t('common.tryAgain'));
        }
      } catch (error: any) {
        console.error('❌ Error scanning power card:', error);
        showError(t('common.error'), t('common.tryAgain'));
      }

      console.log('🧹 Cleanup complete, advancing to next turn');
      isPowerCardProcessingRef.current = false;
      setTimeout(() => {
        console.log('🔄 Calling advanceToNextTurn');
        advanceToNextTurn();
      }, 300);
    },
    [
      comboFlowState,
      players,
      playerIdMap,
      addPowerCard,
      showSuccess,
      showError,
      advanceToNextTurn,
      isPowerCardProcessingRef,
      t,
    ],
  );

  /**
   * Streaming: el jugador confirma el modal de carta obtenida.
   * El backend ya otorgó la carta en el reveal; aquí solo se refleja en la UI
   * y se aplica el efecto (label_fee = -1). Después avanza el turno.
   */
  const handlePowerCardRewardConfirm = useCallback(async () => {
    if (isPowerCardProcessingRef.current) return;
    isPowerCardProcessingRef.current = true;

    const { cardAwarded, playerId: playerIdForReward, playerName: playerNameForReward } =
      comboFlowState;
    setComboFlowState(INITIAL_COMBO_STATE);

    if (!cardAwarded || !playerIdForReward) {
      showError(t('common.error'), t('common.tryAgain'));
      isPowerCardProcessingRef.current = false;
      setTimeout(() => advanceToNextTurn(), 300);
      return;
    }

    try {
      const scoreChange = cardAwarded.effectOnDraw?.scoreChange ?? 0;
      if (scoreChange !== 0) {
        await applyImmediateCardEffect(playerIdForReward, scoreChange);
        showError(
          cardAwarded.name,
          `${playerNameForReward}: ${cardAwarded.description}`,
        );
      } else {
        addPowerCard(playerIdForReward, {
          id: cardAwarded.id,
          name: cardAwarded.name,
          emoji: cardAwarded.emoji,
          type: cardAwarded.type,
          description: cardAwarded.description,
          currentUses: 0,
          usageLimit: cardAwarded.usageLimit,
          isActive: false,
        });
        showSuccess(
          t('gameScreen.cardWonTitle'),
          t('gameScreen.cardWon', { player: playerNameForReward, card: cardAwarded.name }),
        );
      }
    } catch (error: any) {
      console.error('❌ Error applying power card reward:', error);
      showError(t('common.error'), t('common.tryAgain'));
    }

    isPowerCardProcessingRef.current = false;
    setTimeout(() => advanceToNextTurn(), 300);
  }, [
    comboFlowState,
    addPowerCard,
    showSuccess,
    showError,
    advanceToNextTurn,
    isPowerCardProcessingRef,
    applyImmediateCardEffect,
    t,
  ]);

  /** El jugador omite el escáner (cierra el modal). */
  const handlePowerCardScanClose = useCallback(() => {
    console.log('⭕ Power card scan skipped');
    setComboFlowState(INITIAL_COMBO_STATE);
    isPowerCardProcessingRef.current = false;
    setTimeout(() => advanceToNextTurn(), 300);
  }, [advanceToNextTurn, isPowerCardProcessingRef]);

  return {
    comboFlowState,
    activateCombo,
    handleComboNotificationClose,
    handlePowerCardScanned,
    handlePowerCardScanClose,
    handlePowerCardRewardConfirm,
  };
}
