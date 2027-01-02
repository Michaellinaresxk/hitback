import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { View, ScrollView, StatusBar, Modal, StyleSheet, Text } from 'react-native';

// External Components
import AudioPlayer from '@/components/game/AudioPlayer';
import GameEndModal from '@/components/game/GameEndModal';
import GameFeedback, { useFeedback } from '@/components/game/GameFeedback';
import PlayerScoreboard from '@/components/game/PlayerScoreboard';
import BettingModal from '@/components/modal/BettingModal';
import { ComboNotification } from '@/components/rewards/ComboNotification';
import { PowerCardScanModal } from '@/components/powercard/PowerCardScanModal';
import { PowerCardRewardModal } from '@/components/powercard/PowerCardRewardModal';
import AllianceModal from '@/components/modal/AllianceModal';
import FeaturingModal from '@/components/modal/FeaturingModal';
import RecordDealModal from '@/components/modal/RecordDealModal';
import LossStreakModal from '@/components/modal/LossStreakModal';
import DuelModal from '@/components/modal/DuelModal';
import ReactionCoverModal from '@/components/modal/ReactionCoverModal';
import ReactionCardPickerModal from '@/components/modal/ReactionCardPickerModal';
import BackstageModal from '@/components/modal/BackstageModal';
import BackstageTargetModal from '@/components/modal/BackstageTargetModal';
import { styles } from '@/components/game/gameScreen/styles';
import { GameHeader } from '@/components/game/gameScreen/GameHeader';
import { GamePot } from '@/components/game/gameScreen/GamePot';
import { CurrentTurn } from '@/components/game/gameScreen/CurrentTurn';
import { MainAction } from '@/components/game/gameScreen/MainAction';
import PointsAwardModal from '@/components/game/gameScreen/PointsAwardModal';

// Hooks
import { useGameFlow } from '@/hooks/useGameFlow';
import { useGameScreenStore } from '@/hooks/useGameScreenStore';
import { useGameTurnActions } from '@/hooks/useGameTurnActions';
import { useComboFlow } from '@/hooks/useComboFlow';
import { useBettingActions } from '@/hooks/useBettingActions';
import { useFeaturingDuelActions } from '@/hooks/useFeaturingDuelActions';
import { usePointsActions } from '@/hooks/usePointsActions';

// Services
import { gameSessionService } from '@/services/GameSessionService';
import { closeRealtimeRoom, disconnectRealtimeSocket } from '@/services/realtime/realtimeClient';
import StreamingControl from '@/components/game/streaming/StreamingControl';
import { soundEffects } from '@/services/SoundEffectsService';
import { useGameStore } from '@/store/gameStore';
import { useTranslation } from 'react-i18next';
import { useIsFocused, useRouter } from 'expo-router';

// Constants & Utils
import { REPRODUCTION_TIME_LIMIT } from '@/constants/TrackConfig';
import { buildPlayerIdMap, getBackendPlayerId } from '@/utils/game/gameHelpers';
import { PARTNER_REQUIRED_CARDS, REACTION_CARDS, ReactionCardType } from '@/constants/ReactionCard';

// Screens
import GameSetupScreen from './setup-game';
import CityHistoryModal from '@/components/modal/CityHistoryModal';
import TourLandingModal from '@/components/modal/TourLandingModal';
import type { ReactionEvent } from '@/types/backstage.types';
import { MechanicTrigger } from '@/types/worldTour.types';
import { TILE_MECHANICS } from '@/constants/worldTour';
import { Glass, GlassButton } from '@/components/ui/Glass';
import Vinyl from '@/components/ui/Vinyl';
import { theme } from '@/constants/theme';


export default function GameScreen() {
  const router = useRouter();
  // La pestaña queda montada: al volver a ella hay que releer el código de sala.
  useIsFocused();
  const roomCode = gameSessionService.getPendingRoomCode();

  if (!roomCode) return <LocalGameScreen />;
  return (
    <StreamingControl
      key={roomCode}
      roomCode={roomCode}
      onExit={async (finished) => {
        if (finished) {
          await closeRealtimeRoom();
          await gameSessionService.clearCurrentSession();
        }
        gameSessionService.setPendingRoomCode(null);
        disconnectRealtimeSocket();
        router.replace('/');
      }}
    />
  );
}

function LocalGameScreen() {
  const { t } = useTranslation();
  // ── Store ──────────────────────────────────────────────────────────────────
  const {
    players,
    isActive,
    timeLeft,
    showGameEndModal,
    awards,
    round,
    gamePot,
    featuringPlayerId,
    featuringTargetId,
    playMode,
    backstageInterval,
    pendingBackstageCard,
    pendingCityDecision,
    hypeRewards,
    duelActive,
    duelPlayer1Id,
    duelPlayer2Id,
    stopBlastActive,
    stopBlastHolderId,
    placeBetStore,
    setShowGameEndModal,
    createNewGame,
    nextTurn,
    clearBets,
    setGameActive,
    addPowerCard,
    clearFeaturing,
    applyBadReview,
    advancePlayerBoard,
    activateDoublePlatinum,
    setPendingBackstageCard,
    setPendingCityDecision,
  } = useGameScreenStore();

  // ── City History Modal ────────────────────────────────────────────────
  const [showCityHistory, setShowCityHistory] = useState(false);

  const [cityDecisionBusy, setCityDecisionBusy] = useState(false);
  const [cityDecisionError, setCityDecisionError] = useState<string | null>(null);
  const selectedPlayerId = showCityHistory ? players[0]?.id : undefined;
  const handleCloseCityHistory = useCallback(() => setShowCityHistory(false), []);
  const handleOpenCityHistory = useCallback(() => setShowCityHistory(true), []);

  const router = useRouter();

  // ── Game Flow ──────────────────────────────────────────────────────────────
  const {
    flowState,
    resetFlow,
    nextRound,
    handleAudioFinished,
    revealAnswer,
    placeBet: placeBetBackend,
    skipBetting,
    prepareNextRound,
    testConnection,
  } = useGameFlow();

  // ── Tour kickoff (one-time onboarding) ────────────────────────────────────
  const [showKickoff, setShowKickoff] = useState(false);
  const kickoffDismissedRef = useRef(false);
  useEffect(() => {
    if (isActive && round === 0 && !flowState.currentRound && !kickoffDismissedRef.current) {
      setShowKickoff(true);
    }
  }, [isActive, round, flowState.currentRound]);
  const dismissKickoff = useCallback(() => {
    kickoffDismissedRef.current = true;
    setShowKickoff(false);
  }, []);

  // ── Feedback ───────────────────────────────────────────────────────────────
  const {
    messages,
    dismissFeedback,
    showSuccess,
    showError,
    showInfo,
    showWarning,
  } = useFeedback();

  const reconcileCanonicalScores = useCallback(async (): Promise<boolean> => {
    try {
      const { session } = await gameSessionService.getStatus();
      useGameStore.getState().syncPlayersFromBackend(session.players);
      return true;
    } catch (error) {
      console.error('❌ Could not reconcile canonical scores:', error);
      showError(t('common.error'), t('common.tryAgain'));
      return false;
    }
  }, [showError]);

  const settleScoreAdjustments = useCallback(
    async (
      adjustments: { playerId: string; delta: number; reason: string }[],
    ) => {
      const result = await gameSessionService.applyScoreSettlement(adjustments);
      useGameStore.getState().syncPlayersFromBackend(result.players);
    },
    [],
  );

  // ── Local State ────────────────────────────────────────────────────────────
  const [playerIdMap, setPlayerIdMap] = useState<Record<string, string>>({});
  const [gameStarted, setGameStarted] = useState(false);
  const gameInitializedRef = useRef(false);
  const [showAllianceModal, setShowAllianceModal] = useState(false);
  const [showRecordDealModal, setShowRecordDealModal] = useState(false);
  const [recordDealOwnerId, setRecordDealOwnerId] = useState<string | null>(null);
  const [showBackstageModal, setShowBackstageModal] = useState(false);
  const [backstageBusy, setBackstageBusy] = useState(false);
  const [backstageTargetType, setBackstageTargetType] = useState<ReactionCardType | null>(null);
  const [allianceLockedPlayerId, setAllianceLockedPlayerId] = useState<string | null>(null);
  const [reactionCover, setReactionCover] = useState<ReactionEvent | null>(null);
  const [reactionTarget, setReactionTarget] = useState<{
    id: string;
    name: string;
    score: number;
  } | null>(null);
  const isNextRoundBusyRef = useRef(false);
  const landingEventRef = useRef<any>(null);
  const restoredDecisionKeyRef = useRef<string | null>(null);

  // ── Turn Actions (must be before hooks that depend on advanceToNextTurn) ───
  const { advanceToNextTurn, resetProcessingRefs, isPowerCardProcessingRef } =
    useGameTurnActions({ nextTurn, prepareNextRound });
  const advanceToNextTurnWithBackstage = useCallback(() => {
    if (landingEventRef.current) return;
    const pending = useGameStore.getState().pendingBackstageCard;
    if (pending) {
      setBackstageBusy(false);
      // Delay to avoid iOS freeze when another modal (e.g. TourLandingModal) is dismissing.
      setTimeout(() => {
        const stillPending = useGameStore.getState().pendingBackstageCard;
        if (stillPending) setShowBackstageModal(true);
      }, 350);
      return;
    }
    advanceToNextTurn();
  }, [advanceToNextTurn]);

  // ── Combo Flow ─────────────────────────────────────────────────────────────
  const {
    comboFlowState,
    activateCombo,
    handleComboNotificationClose,
    handlePowerCardScanned,
    handlePowerCardScanClose,
    handlePowerCardRewardConfirm,
  } = useComboFlow({
    playMode: playMode ?? 'physical',
    players,
    playerIdMap,
    addPowerCard,
    showSuccess,
    showError,
    advanceToNextTurn: advanceToNextTurnWithBackstage,
    resetProcessingRefs,
    isPowerCardProcessingRef,
    applyImmediateCardEffect: async (playerId, scoreChange) => {
      // Backend-first: do not mutate local score before server confirmation.
      const backendId = getBackendPlayerId(playerId, players, playerIdMap);
      try {
        await settleScoreAdjustments([
          { playerId: backendId, delta: scoreChange, reason: 'LABEL_FEE' },
        ]);
      } catch (error) {
        await reconcileCanonicalScores();
        throw error;
      }
    },
  });

  // ── Betting Actions ────────────────────────────────────────────────────────
  const {
    showBettingModal,
    setShowBettingModal,
    handleStartBetting,
    handlePlaceBet,
    handleConfirmBets,
    handleSkipBetting,
  } = useBettingActions({
    players,
    playerIdMap,
    flowState,
    placeBetStore,
    placeBetBackend,
    skipBetting,
    showSuccess,
    showError,
    showInfo,
  });

  // Backstage (reaction card) always has priority over betting to avoid modal overlap.
  const handleStartBettingSafe = useCallback(() => {
    if (useGameStore.getState().pendingBackstageCard || showBackstageModal) return;
    handleStartBetting();
  }, [handleStartBetting, showBackstageModal]);

  useEffect(() => {
    if (pendingBackstageCard && showBettingModal) {
      setShowBettingModal(false);
    }
  }, [pendingBackstageCard, showBettingModal, setShowBettingModal]);

  const syncCanonicalResponse = useCallback((response: any) => {
    if (playMode !== 'digital' && response?.event?.type === 'REACTION_CARD') {
      // Con retraso para no abrirla mientras se cierra otro modal (bloquea iOS).
      setTimeout(() => setReactionCover(response.event), 350);
    }
    if (Array.isArray(response?.players)) {
      useGameStore.getState().syncPlayersFromBackend(response.players);
    }
    const session = response?.session;
    const backendToLocal = Object.fromEntries(
      Object.entries(playerIdMap).map(([local, backend]) => [backend, local]),
    );
    const alliancesSource = response?.alliances || session?.alliances || [];
    const mappedAlliances = alliancesSource
      .filter((a: any) => a.status === 'active' && a.roundsLeft > 0)
      .map((a: any) => ({
        id: a.id,
        player1Id: backendToLocal[a.player1Id] || a.player1Id,
        player2Id: backendToLocal[a.player2Id] || a.player2Id,
        roundsLeft: a.roundsLeft,
        createdAtRound: a.createdAtRound,
      }));
    const activeEffects = (response?.activeEffects || session?.activeEffects || []).filter((e: any) => e.status === 'active');
    const stopBlast = activeEffects.find((e: any) => e.type === 'STOP_BLAST');
    const duel = activeEffects.find((e: any) => e.type === 'DUEL');
    const featuring = activeEffects.find((e: any) => e.type === 'FEATURING');

    useGameStore.setState({
      alliances: mappedAlliances,
      doublePlatinumActive: Boolean(session?.doublePlatinumActive ?? useGameStore.getState().doublePlatinumActive),
      stopBlastActive: Boolean(stopBlast),
      stopBlastHolderId: stopBlast ? (backendToLocal[stopBlast.sourcePlayerId] || stopBlast.sourcePlayerId) : null,
      duelActive: Boolean(duel),
      duelPlayer1Id: duel ? (backendToLocal[duel.targetPlayerIds?.[0]] || duel.targetPlayerIds?.[0] || null) : null,
      duelPlayer2Id: duel ? (backendToLocal[duel.targetPlayerIds?.[1]] || duel.targetPlayerIds?.[1] || null) : null,
      featuringPlayerId: featuring ? (backendToLocal[featuring.sourcePlayerId] || featuring.sourcePlayerId) : null,
      featuringTargetId: featuring ? (backendToLocal[featuring.targetPlayerIds?.[0]] || featuring.targetPlayerIds?.[0] || null) : null,
    } as any);
  }, [playerIdMap, playMode]);

  const handleServerFeaturing = useCallback(async (portadorId: string, targetId: string) => {
    try {
      const response = await gameSessionService.applyReactionCard({
        sourcePlayerId: getBackendPlayerId(portadorId, players, playerIdMap),
        cardType: 'FEATURING',
        targetPlayerId: getBackendPlayerId(targetId, players, playerIdMap),
        idempotencyKey: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      });
      if (!response?.success) throw new Error(response?.error || 'No se pudo aplicar FEATURING');
      syncCanonicalResponse(response);
      if (useGameStore.getState().pendingBackstageCard?.cardType === 'FEATURING') {
        setPendingBackstageCard(null);
        setShowBackstageModal(false);
        advanceToNextTurn();
      }
    } catch (error) {
      if (useGameStore.getState().pendingBackstageCard?.cardType === 'FEATURING') {
        setPendingBackstageCard(null);
        setShowBackstageModal(false);
      }
      showError(t('common.error'), t('common.tryAgain'));
      await reconcileCanonicalScores();
    }
  }, [players, playerIdMap, syncCanonicalResponse, showError, reconcileCanonicalScores, setPendingBackstageCard, advanceToNextTurn]);

  const handleServerRecordDeal = useCallback(async (ownerId: string, signedId: string) => {
    try {
      const response = await gameSessionService.applyReactionCard({
        sourcePlayerId: getBackendPlayerId(ownerId, players, playerIdMap),
        cardType: 'RECORD_DEAL',
        targetPlayerId: getBackendPlayerId(signedId, players, playerIdMap),
        idempotencyKey: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      });
      if (!response?.success) throw new Error(response?.error || 'No se pudo aplicar RECORD DEAL');
      syncCanonicalResponse(response);
      if (useGameStore.getState().pendingBackstageCard?.cardType === 'RECORD_DEAL') {
        setPendingBackstageCard(null);
        setShowBackstageModal(false);
        // El efecto dura 2 rondas en backend; localmente igual avanzamos turno.
        advanceToNextTurn();
      }
    } catch (error) {
      if (useGameStore.getState().pendingBackstageCard?.cardType === 'RECORD_DEAL') {
        setPendingBackstageCard(null);
        setShowBackstageModal(false);
      }
      showError(t('common.error'), t('common.tryAgain'));
      await reconcileCanonicalScores();
    }
  }, [players, playerIdMap, syncCanonicalResponse, showError, reconcileCanonicalScores, setPendingBackstageCard, advanceToNextTurn]);

  const handleServerDuel = useCallback(async (challengerId: string, opponentId: string) => {
    try {
      const response = await gameSessionService.applyReactionCard({
        sourcePlayerId: getBackendPlayerId(challengerId, players, playerIdMap),
        cardType: 'DUEL',
        targetPlayerId: getBackendPlayerId(opponentId, players, playerIdMap),
        idempotencyKey: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      });
      if (!response?.success) throw new Error(response?.error || 'No se pudo aplicar DUEL');
      syncCanonicalResponse(response);
      const wasBackstageDuel =
        useGameStore.getState().pendingBackstageCard?.cardType === 'DUEL';
      if (wasBackstageDuel) {
        setPendingBackstageCard(null);
        setShowBackstageModal(false);
      }
      // Advance turn after duel is applied (local nextTurn no longer decrements freeze counters).
      advanceToNextTurnWithBackstage();
    } catch (error) {
      const wasBackstageDuel =
        useGameStore.getState().pendingBackstageCard?.cardType === 'DUEL';
      if (wasBackstageDuel) {
        setPendingBackstageCard(null);
        setShowBackstageModal(false);
      }
      showError(t('common.error'), t('common.tryAgain'));
      await reconcileCanonicalScores();
    }
  }, [players, playerIdMap, syncCanonicalResponse, showError, reconcileCanonicalScores, setPendingBackstageCard, advanceToNextTurn, advanceToNextTurnWithBackstage]);

  // ── Featuring & Duel Actions ───────────────────────────────────────────────
  const {
    showFeaturingModal,
    featuringPortadorId,
    handleFeaturingPlayer,
    handleFeaturingPartnerSelected,
    closeFeaturingModal,
    showDuelModal,
    duelChallengerId,
    openDuelModal,
    handleDuelOpponentSelected,
    closeDuelModal,
  } = useFeaturingDuelActions({
    featuringPlayerId,
    clearFeaturing,
    activateFeaturing: handleServerFeaturing as any,
    activateDuel: handleServerDuel as any,
  });

  // ── Points Actions ─────────────────────────────────────────────────────────
  const {
    showPointsModal,
    setShowPointsModal,
    bSideNotices,
    setBSideNotices,
    lastAwardedPointsRef,
    handleAwardPoints,
    handleWrongAnswer,
    landingEvent,
    setLandingEvent,
  } = usePointsActions({
    flowState,
    players,
    playerIdMap,
    advancePlayerBoard,
    revealAnswer,
    clearFeaturing,
    clearBets,
    featuringPlayerId,
    featuringTargetId,

    advanceToNextTurn: advanceToNextTurnWithBackstage,
    activateCombo,
    onBackstageReady: () => {
      setBackstageBusy(false);
      setTimeout(() => {
        if (useGameStore.getState().pendingBackstageCard) {
          setShowBackstageModal(true);
        }
      }, 350);
    },
    showSuccess,
    showError,
    showInfo,
    showWarning,
  });

  // ── Derived State ──────────────────────────────────────────────────────────
  const sortedPlayers = useMemo(
    () => [...players].sort((a, b) => b.score - a.score),
    [players],
  );

  const bettingButtonVisible = useMemo(() => {
    const roundNumber = flowState.currentRound?.number || 0;
    return (
      roundNumber > 1 &&
      flowState.phase === 'betting' &&
      !flowState.hasPlacedBet &&
      !flowState.audioPlaying
    );
  }, [
    flowState.currentRound?.number,
    flowState.phase,
    flowState.hasPlacedBet,
    flowState.audioPlaying,
  ]);

  const canStart = useMemo(() => {
    if (comboFlowState.isActive) {
      console.log('⛔ canStart blocked by comboFlowState.isActive');
      return false;
    }
    const result =
      !flowState.isLoading &&
      (flowState.phase === 'answer' || flowState.phase === 'idle');
    console.log(`✅ canStart result: ${result}`);
    return result;
  }, [flowState.isLoading, flowState.phase, comboFlowState.isActive]);

  const reactionDisabledCards = useMemo(() => {
    const disabled: Partial<Record<ReactionCardType, string>> = {};
    if (duelActive) disabled.DUEL = t('backstage.alreadyActive');
    if (stopBlastActive) disabled.STOP_BLAST = t('backstage.alreadyActive');
    // Las cartas de compañero requieren 3 jugadores: se muestran deshabilitadas
    // con el motivo, para que el modal explique por qué no se pueden activar.
    if (players.length < 3) {
      const reason = t('backstage.partnerRequiredDisabled');
      PARTNER_REQUIRED_CARDS.forEach((cardType) => {
        disabled[cardType] = reason;
      });
    }
    return disabled;
  }, [duelActive, stopBlastActive, players.length, t]);

  // Ninguna carta se oculta: con 2 jugadores las restringidas aparecen
  // deshabilitadas y el propio modal explica el motivo.
  const hiddenReactionCards = useMemo<ReactionCardType[]>(() => [], []);

  const committedFeaturingIds = useMemo<string[]>(() => {
    const ids: string[] = [];
    if (featuringPlayerId) ids.push(featuringPlayerId);
    if (featuringTargetId) ids.push(featuringTargetId);
    return ids;
  }, [featuringPlayerId, featuringTargetId]);

  const canShowBSide =
    bSideNotices.length > 0 &&
    !showKickoff &&
    !showCityHistory &&
    reactionCover === null &&
    !landingEvent &&
    !showPointsModal &&
    !showBettingModal &&
    !showAllianceModal &&
    !showFeaturingModal &&
    !showRecordDealModal &&
    !showDuelModal &&
    !comboFlowState.isActive &&
    !showBackstageModal &&
    !pendingBackstageCard &&
    !backstageTargetType &&
    reactionTarget === null &&
    !showGameEndModal;

  // iOS no abre un modal mientras otro se cierra (el de la llegada a la ciudad):
  // sin esta espera, el aviso de B-SIDE no salía.
  const [showBSide, setShowBSide] = useState(false);
  useEffect(() => {
    if (!canShowBSide) {
      setShowBSide(false);
      return;
    }
    const timer = setTimeout(() => setShowBSide(true), 600);
    return () => clearTimeout(timer);
  }, [canShowBSide]);

  const initializeGame = useCallback(async () => {
    try {
      console.log('🎮 Initializing game...');
      // Use ref to avoid infinite loop - set playerIdMap only once
      if (!gameInitializedRef.current) {
        gameInitializedRef.current = true;
        setPlayerIdMap(buildPlayerIdMap(players));
      }
      await soundEffects.initialize();
      const isConnected = await testConnection();
      if (!isConnected) {
        showWarning(
          t('gameScreen.backendDisconnectedTitle'),
          t('gameScreen.backendDisconnectedMessage'),
        );
      }
      setGameStarted(true);
      console.log('✅ Game initialized');
    } catch (error) {
      console.error('❌ Error initializing game:', error);
      showError(t('gameScreen.initErrorTitle'), t('gameScreen.initErrorMessage'));
    }
  }, [soundEffects, testConnection, showWarning, showError, t]);

  // ── Effects ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (isActive && players.length >= 2 && !gameStarted && !gameInitializedRef.current) {
      initializeGame();
    }
  }, [isActive, players.length, gameStarted]);

  useEffect(() => {
    landingEventRef.current = landingEvent;
  }, [landingEvent]);

  // Mark active decision as already shown so restore effect doesn't reopen it.
  useEffect(() => {
    if (pendingCityDecision && landingEvent) {
      restoredDecisionKeyRef.current = `${pendingCityDecision.playerId}:${pendingCityDecision.position}`;
    }
  }, [pendingCityDecision, landingEvent]);

  // Restore: if session has pending city decision, reconstruct landing modal.
  useEffect(() => {
    if (!pendingCityDecision) {
      restoredDecisionKeyRef.current = null;
      return;
    }
    const key = `${pendingCityDecision.playerId}:${pendingCityDecision.position}`;
    if (restoredDecisionKeyRef.current === key) return;
    if (landingEventRef.current || landingEvent || showPointsModal || showBettingModal || comboFlowState.isActive || showBackstageModal) return;
    const routes = useGameStore.getState().worldTourRoutes;
    const localPlayerId = Object.keys(playerIdMap).find(
      (id) => playerIdMap[id] === pendingCityDecision.playerId,
    );
    if (!localPlayerId || !routes) return;
    const route = routes[localPlayerId];
    const tile = route?.[pendingCityDecision.position];
    const player = players.find((p) => p.id === localPlayerId);
    if (!tile || !player) return;
    restoredDecisionKeyRef.current = key;
    const restored = {
      tile,
      playerId: localPlayerId,
      playerName: player.name,
      isActTransition: false,
    };
    landingEventRef.current = restored as any;
    setLandingEvent(restored);
  }, [pendingCityDecision, showPointsModal, showBettingModal, comboFlowState.isActive, showBackstageModal, playerIdMap, players, setLandingEvent]);

  useEffect(() => {
    if (flowState.phase === 'question' && flowState.currentRound) {
      setShowPointsModal(true);
    }
  }, [flowState.phase, flowState.currentRound, setShowPointsModal]);

  useEffect(() => {
    if (
      playMode === 'digital' &&
      pendingBackstageCard &&
      !showBackstageModal &&
      !backstageBusy &&
      !backstageTargetType &&
      !landingEvent &&
      !comboFlowState.isActive &&
      !showPointsModal &&
      !showBettingModal &&
      !showFeaturingModal &&
      !showDuelModal &&
      !showAllianceModal &&
      !showRecordDealModal &&
      reactionTarget === null &&
      !showGameEndModal
    ) {
      // Prioridad: backstage antes que B-SIDE; B-SIDE se muestra al cerrar backstage.
      setShowBackstageModal(true);
    }
  }, [
    playMode,
    pendingBackstageCard,
    showBackstageModal,
    backstageBusy,
    backstageTargetType,
    landingEvent,
    comboFlowState.isActive,
    showPointsModal,
    showBettingModal,
    showFeaturingModal,
    showDuelModal,
    showAllianceModal,
    showRecordDealModal,
    reactionTarget,
    showGameEndModal,
  ]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleNextRound = useCallback(async () => {
    if (isNextRoundBusyRef.current) return;
    isNextRoundBusyRef.current = true;
    console.log('🎵 Next Round button pressed');
    try {
      const pending = useGameStore.getState().pendingBackstageCard;
      if (pending) {
        // La carta pendiente se cumple sola al abrir la siguiente ronda.
        setPendingBackstageCard(null);
        setShowBackstageModal(false);
        setBackstageTargetType(null);
      }
      await nextRound();
      if (pending) await reconcileCanonicalScores();
    } finally {
      isNextRoundBusyRef.current = false;
    }
  }, [nextRound, reconcileCanonicalScores, setPendingBackstageCard]);

  /** Cierra la partida y limpia la ronda y los jugadores para la siguiente. */
  const handleNewGame = useCallback(async (): Promise<boolean> => {
    try {
      await gameSessionService.clearCurrentSession();
    } catch (error) {
      console.error('Could not clear the saved session:', error);
      showError(t('gameScreen.initErrorTitle'), t('gameScreen.savedSessionDeleteError'));
      return false;
    }

    setShowGameEndModal(false);
    setBSideNotices([]);
    setGameActive(false);
    setGameStarted(false);
    gameInitializedRef.current = false;
    resetFlow();
    soundEffects.dispose();
    createNewGame();
    return true;
  }, [setShowGameEndModal, setBSideNotices, setGameActive, resetFlow, createNewGame, showError, t]);

  const handleBackToMenu = useCallback(async () => {
    if (await handleNewGame()) router.replace('/');
  }, [handleNewGame, router]);

  const handleScoreboardUsePowerCard = useCallback(
    async (playerId: string, cardId: string) => {
      const player = players.find((p) => p.id === playerId);
      if (!player) {
        showError(t('gameScreen.initErrorTitle'), t('gameScreen.playerNotFound'));
        return;
      }

      const storePlayer = player as any;
      const powerCard = storePlayer.powerCards?.find(
        (pc: any) => pc.id === cardId,
      );
      if (!powerCard) {
        showError(t('gameScreen.initErrorTitle'), t('gameScreen.cardNotFound'));
        return;
      }
      if (powerCard.currentUses >= powerCard.usageLimit) {
        showError(t('gameScreen.initErrorTitle'), t('gameScreen.cardAlreadyUsed'));
        return;
      }
      if (storePlayer.boostActive) {
        showError(t('gameScreen.initErrorTitle'), t('gameScreen.boostAlreadyActive'));
        return;
      }

      console.log(
        `⚡ Activating PowerCard: ${powerCard.name} for ${player.name}`,
      );

      try {
        const backendPlayerId = getBackendPlayerId(
          playerId,
          players,
          playerIdMap,
        );
        const result = await gameSessionService.usePowerCard(
          backendPlayerId,
          cardId,
        );

        if (result.success) {
          (useGameStore.getState() as any).usePowerCard(playerId, cardId);
          const cardTypeLower = ((powerCard as any).type || '').toLowerCase();
          const toastMessage =
            cardTypeLower === 'festival'
              ? t('gameScreen.festivalToast', { player: player.name, card: powerCard.name })
              : t('gameScreen.boostToast', { player: player.name, card: powerCard.name });
          showSuccess(t('gameScreen.cardActivated'), toastMessage);
          console.log(`✅ PowerCard used: ${powerCard.name}`);
        } else {
          showError(t('gameScreen.initErrorTitle'), t('gameScreen.cardActivateError'));
        }
      } catch (error: any) {
        console.error('❌ Error using power card:', error);
        showError(
          t('gameScreen.initErrorTitle'),
          t('gameScreen.powerCardUseError'),
        );
      }
    },
    [players, playerIdMap, showSuccess, showError, t],
  );

  const landingBackendPlayerId = landingEvent
    ? getBackendPlayerId(landingEvent.playerId, players, playerIdMap)
    : null;
  const landingCityDecisionPending = Boolean(
    landingEvent &&
      pendingCityDecision &&
      landingBackendPlayerId &&
      pendingCityDecision.playerId === landingBackendPlayerId &&
      pendingCityDecision.position === landingEvent.tile.position
  );
  const landingPlayer = landingEvent ? players.find((p) => p.id === landingEvent.playerId) : null;

  const handleResolveCityDecision = useCallback(
    async (choice: 'teaser' | 'release') => {
      if (!landingEvent || !landingCityDecisionPending || cityDecisionBusy) return;
      const backendPlayerId = getBackendPlayerId(landingEvent.playerId, players, playerIdMap);
      setCityDecisionBusy(true);
      setCityDecisionError(null);
      try {
        const res = await gameSessionService.submitCityDecision({
          playerId: backendPlayerId,
          position: landingEvent.tile.position,
          choice,
        });
        if (!res?.success) throw new Error((res as any)?.error || 'No se pudo aplicar la decisión');
        if (Array.isArray(res.players)) {
          useGameStore.getState().syncPlayersFromBackend(res.players);
        }
        setPendingCityDecision(null);
        restoredDecisionKeyRef.current = null;
        setCityDecisionError(null);

        if (res.gameOver && (res as any).gameWinner) {
          landingEventRef.current = null;
          setLandingEvent(null);
          setTimeout(async () => {
            await useGameStore.getState().endGame().catch(() => {});
          }, 800);
          return;
        }

        // After decision: continue with tile mechanic then next round/backstage.
        const mechanicTrigger = (players.length < 3 && landingEvent.tile.tileType === 'rival_band')
          ? null
          : TILE_MECHANICS[landingEvent.tile.tileType];
        landingEventRef.current = null;
        setLandingEvent(null);
        if (!mechanicTrigger) {
          advanceToNextTurnWithBackstage();
          return;
        }
        switch (mechanicTrigger) {
          case 'reaction_card':
            advanceToNextTurnWithBackstage();
            break;
          case 'duel':
            if (players.length >= 3) openDuelModal(landingEvent.playerId);
            else advanceToNextTurnWithBackstage();
            break;
          case 'double_points':
            try {
              await gameSessionService.activateDoublePlatinum();
              activateDoublePlatinum();
            } catch (error) {
              showError(
                t('gameScreen.initErrorTitle'),
                t('gameScreen.doublePlatinumError'),
              );
            }
            advanceToNextTurnWithBackstage();
            break;
          default:
            advanceToNextTurnWithBackstage();
        }
      } catch (e: any) {
        setCityDecisionError(t('common.tryAgain'));
      } finally {
        setCityDecisionBusy(false);
      }
    },
    [
      landingEvent,
      landingCityDecisionPending,
      cityDecisionBusy,
      players,
      playerIdMap,
      setPendingCityDecision,
      setLandingEvent,
      advanceToNextTurnWithBackstage,
      activateDoublePlatinum,
      openDuelModal,
      showError,
      t,
    ],
  );

  const handleTourLandingContinue = useCallback(
    async (mechanicTrigger: MechanicTrigger | null) => {
      if (landingCityDecisionPending) return;
      landingEventRef.current = null;
      setLandingEvent(null);

      if (!mechanicTrigger) {
        advanceToNextTurnWithBackstage();
        return;
      }

      switch (mechanicTrigger) {
        case 'reaction_card':
          advanceToNextTurnWithBackstage();
          break;
        case 'duel':
          // DUEL necesita otro jugador: con 2 ni se ofrece ni se avisa.
          if (players.length >= 3 && landingEvent) {
            openDuelModal(landingEvent.playerId);
          } else {
            advanceToNextTurnWithBackstage();
          }
          break;
        case 'double_points':
          try {
            await gameSessionService.activateDoublePlatinum();
            activateDoublePlatinum();
            advanceToNextTurnWithBackstage();
          } catch (error) {
            showError(
              t('gameScreen.initErrorTitle'),
              t('gameScreen.doublePlatinumError'),
            );
          }
          break;
        default:
          advanceToNextTurnWithBackstage();
      }
    },
    [
      setLandingEvent,
      advanceToNextTurnWithBackstage,
      landingEvent,
      activateDoublePlatinum,
      openDuelModal,
      showError,
      players.length,
      t,
      landingCityDecisionPending,
    ],
  );

  const handleReactionCard = useCallback(
    async (cardType: ReactionCardType, playerId: string, targetLocalId?: string) => {
      // FEATURING / DUEL / ALLIANCE requieren otro jugador. Con 2 jugadores
      // ningún modal de selección debe abrirse (ni backstage, ni picker, ni landing).
      // DUEL y ALLIANCE ni se ofrecen: se ignora en silencio, sin aviso rojo.
      if (PARTNER_REQUIRED_CARDS.includes(cardType) && players.length < 3) {
        if (cardType !== 'DUEL' && cardType !== 'ALLIANCE') {
          showError(
            t('backstage.partnerRequiredTitle', { card: cardType }),
            t('backstage.partnerRequiredMessage'),
          );
        }
        return;
      }
      try {
        // Selection-first cards: open UI, command sent on confirmation
        if (cardType === 'FEATURING') {
          handleFeaturingPlayer(playerId);
          return;
        }
        if (cardType === 'RECORD_DEAL') {
          setRecordDealOwnerId(playerId);
          setShowRecordDealModal(true);
          return;
        }
        if (cardType === 'ALLIANCE') {
          const pending = useGameStore.getState().pendingBackstageCard;
          setAllianceLockedPlayerId(
            playMode === 'digital' && pending?.cardType === 'ALLIANCE'
              ? playerId
              : null,
          );
          setShowAllianceModal(true);
          return;
        }
        if (cardType === 'DUEL') {
          openDuelModal(playerId);
          return;
        }

        const sourceBackendId = getBackendPlayerId(playerId, players, playerIdMap);
        const targetBackendId = getBackendPlayerId(
          targetLocalId ?? playerId,
          players,
          playerIdMap,
        );
        const payload: Record<string, any> = {};
        // COPYRIGHTS es automático: el server toma el ganador/puntos de la ronda anterior.
        // (No enviamos target manual ni dependemos del payload del cliente.)
        const needsTarget = false;

        const response = await gameSessionService.applyReactionCard({
          sourcePlayerId: sourceBackendId,
          cardType,
          targetPlayerId: needsTarget ? targetBackendId : undefined,
          payload,
          idempotencyKey: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        });

        if (!response?.success) {
          throw new Error(response?.error || 'No se pudo aplicar la Reaction Card');
        }

        syncCanonicalResponse(response);

        if (playMode === 'digital') {
          const pending = useGameStore.getState().pendingBackstageCard;
          if (pending && pending.cardType === cardType) {
            setPendingBackstageCard(null);
            setShowBackstageModal(false);
            // Backstage card resolved: advance turn. Freeze/stop-blast/duel counters
            // are canonical in backend and synced via hydrateActiveEffects (nextTurn
            // no longer decrements them locally).
            advanceToNextTurn();
          }
        }

        // En Vinilo la portada ya cuenta lo que pasó.
        if (playMode !== 'digital') return;

        const cardLabel = REACTION_CARDS.find((c) => c.type === cardType)?.label ?? cardType;
        if (response.event?.reason === 'ALREADY_ACTIVE') {
          showInfo(cardLabel, t('backstage.noEffect.ALREADY_ACTIVE'));
          return;
        }

        if (cardType === 'CHARITY_SHOW' && response.event) {
          if (response.event.noEffect) {
            const reason =
              response.event.reason === 'LEADER_NO_POINTS'
                ? t('backstage.noEffect.CHARITY_SHOW_LEADER')
                : t('backstage.noEffect.CHARITY_SHOW_RECIPIENT');
            showInfo(cardLabel, reason);
          } else {
            showSuccess(cardLabel, t('backstage.charityApplied', { leader: response.event.leaderName, recipient: response.event.recipientName }));
          }
        }

        // Feedback visible con nombres reales: sin él, ROYALTIES y COPYRIGHTS
        // parecía que "no hacían nada".
        if (cardType === 'ROYALTIES' && response.event) {
          if (response.event.noEffect) {
            showInfo(cardLabel, t('backstage.noEffect.ROYALTIES', { holder: players.find((p) => p.id === playerId)?.name ?? '' }));
          } else {
            const holderName = players.find((p) => p.id === playerId)?.name ?? '';
            const leaderName =
              players.find((p) => playerIdMap[p.id] === response.event.leaderId)?.name ??
              t('backstage.effectLeaderFallback');
            showSuccess(
              cardLabel,
              t('backstage.royaltiesApplied', { holder: holderName, leader: leaderName }),
            );
          }
        }
        if (cardType === 'COPYRIGHTS' && response.event) {
          if (response.event.deduction > 0) {
            const holderName = players.find((p) => p.id === playerId)?.name ?? '';
            const targetName =
              players.find((p) => playerIdMap[p.id] === response.event.targetPlayerId)?.name ??
              t('backstage.effectTargetFallback');
            showSuccess(
              cardLabel,
              t('backstage.copyrightsApplied', {
                holder: holderName,
                amount: response.event.deduction,
                target: targetName,
              }),
            );
          } else {
            showInfo(cardLabel, t('backstage.noEffect.COPYRIGHTS'));
          }
        }
      } catch (error) {
        console.error('❌ Reaction Card command failed:', error);
        await reconcileCanonicalScores();
        if (playMode === 'digital') {
          const pending = useGameStore.getState().pendingBackstageCard;
          if (pending && pending.cardType === cardType) {
            setPendingBackstageCard(null);
            setShowBackstageModal(false);
            setBackstageTargetType(null);
          }
        }
        showError(t('common.error'), t('common.tryAgain'));
      }
    },
    [
      handleFeaturingPlayer,
      openDuelModal,
      players,
      playerIdMap,
      lastAwardedPointsRef,
      syncCanonicalResponse,
      reconcileCanonicalScores,
      showError,
      showSuccess,
      showInfo,
      playMode,
      setPendingBackstageCard,
      advanceToNextTurn,
      t,
    ],
  );

  const handleBackstageUse = useCallback(async () => {
    if (!pendingBackstageCard || backstageBusy) return;
    const localPlayerId = Object.keys(playerIdMap).find(
      (localId) => playerIdMap[localId] === pendingBackstageCard.playerId,
    );
    if (!localPlayerId) {
      showError(t('common.error'), t('common.tryAgain'));
      return;
    }

    // Con 2 jugadores no hay con quién compartir la carta: no pasa nada y se sigue.
    if (PARTNER_REQUIRED_CARDS.includes(pendingBackstageCard.cardType) && players.length < 3) {
      setPendingBackstageCard(null);
      setShowBackstageModal(false);
      advanceToNextTurn();
      return;
    }

    setBackstageBusy(true);
    // Hide backstage first to avoid two RN Modals open at once (freeze), then run action.
    setShowBackstageModal(false);
    try {
      // Let iOS modal dismiss animation finish before opening another modal
      // (selection-first cards like FEATURING open the next modal immediately).
      await new Promise((resolve) => setTimeout(resolve, 350));
      await handleReactionCard(pendingBackstageCard.cardType, localPlayerId);
      // If pending was cleared by the handler, keep backstage hidden.
      // If still pending (selection-first flow), selection modal is now in control.
    } finally {
      setBackstageBusy(false);
    }
  }, [pendingBackstageCard, backstageBusy, playerIdMap, players.length, handleReactionCard, setPendingBackstageCard, advanceToNextTurn, showError, t]);

  const handleBackstageTargetSelect = useCallback(
    async (targetLocalId: string) => {
      if (!pendingBackstageCard || !backstageTargetType || backstageBusy) return;
      const localPlayerId = Object.keys(playerIdMap).find(
        (localId) => playerIdMap[localId] === pendingBackstageCard.playerId,
      );
      if (!localPlayerId) {
        showError(t('common.error'), t('common.tryAgain'));
        return;
      }
      setBackstageBusy(true);
      try {
        await handleReactionCard(backstageTargetType, localPlayerId, targetLocalId);
        const stillPending = useGameStore.getState().pendingBackstageCard;
        if (!stillPending || stillPending.cardType !== backstageTargetType) {
          setBackstageTargetType(null);
        }
      } finally {
        setBackstageBusy(false);
      }
    },
    [pendingBackstageCard, backstageTargetType, backstageBusy, playerIdMap, handleReactionCard, showError],
  );

  const pendingBackstageCityName = pendingBackstageCard?.cityId
    ? t(`tour.cities.${pendingBackstageCard.cityId}.city`, {
        defaultValue: pendingBackstageCard.cityId,
      })
    : undefined;

  // Nombres reales para la explicación del efecto en el modal de backstage.
  const backstageHolderName = pendingBackstageCard
    ? players.find((p) => playerIdMap[p.id] === pendingBackstageCard.playerId)?.name
    : undefined;
  const backstagePlayerNames = {
    holder: backstageHolderName,
    // En MUTE el afectado es el propio portador (current player en Stream).
    target:
      pendingBackstageCard?.cardType === 'MUTE' ? backstageHolderName : undefined,
    leader: sortedPlayers[0]?.name,
    recipient: sortedPlayers[sortedPlayers.length - 1]?.name,
  };
  const backstageUnavailableReason =
    pendingBackstageCard &&
    PARTNER_REQUIRED_CARDS.includes(pendingBackstageCard.cardType) &&
    players.length < 3
      ? t('backstage.partnerRequiredMessage')
      : null;

  // ── Early Returns ──────────────────────────────────────────────────────────
  if (!isActive && !showGameEndModal) {
    return <GameSetupScreen />;
  }

  if (!isActive && showGameEndModal) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle='light-content' />
        <GameEndModal
          visible={true}
          players={players as any}
          awards={awards}
          gameTimeElapsed={1200 - timeLeft}
          totalRounds={round}
          onNewGame={handleNewGame}
          onBackToMenu={handleBackToMenu}
        />
      </View>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <View style={styles.container}>
      <StatusBar barStyle='light-content' />
      <GameFeedback messages={messages} onMessageDismiss={dismissFeedback} />

      <ScrollView>
        <GameHeader
          timeLeft={timeLeft}
          currentPhase={flowState.phase}
        />
        {gamePot?.tokens > 0 && <GamePot tokens={gamePot.tokens} />}

        {flowState.audioPlaying &&
          flowState.audioUrl &&
          flowState.currentRound && (
            <AudioPlayer
              previewUrl={flowState.audioUrl}
              trackTitle={t('gameScreen.listen')}
              artist={t(`game.questionTypes.${flowState.currentRound.question.type}`, { defaultValue: '' })}
              duration={REPRODUCTION_TIME_LIMIT}
              autoPlay={true}
              onAudioFinished={handleAudioFinished}
            />
          )}

        <CurrentTurn round={round} currentPhase={flowState.phase} />

        <MainAction
          isLoading={flowState.isLoading}
          currentPhase={flowState.phase}
          canStartNextRound={canStart}
          onNextRound={handleNextRound}
          questionVisible={flowState.questionVisible}
          currentRound={flowState.currentRound}
          onStartBetting={handleStartBettingSafe}
          onSkipBetting={handleSkipBetting}
          showBettingButton={bettingButtonVisible}
          onReopenQuestion={() => setShowPointsModal(true)}
        />

        <PlayerScoreboard
          players={sortedPlayers}
          onUsePowerCard={handleScoreboardUsePowerCard}
          canUsePowerCards={
            flowState.phase === 'betting' ||
            flowState.phase === 'question' ||
            flowState.phase === 'idle'
          }
          onPlayerPress={playMode === 'digital' ? undefined : setReactionTarget}
          duelPlayer1Id={duelPlayer1Id}
          duelPlayer2Id={duelPlayer2Id}
          stopBlastHolderId={stopBlastHolderId}
          featuringPlayerId={featuringPlayerId}
          featuringTargetId={featuringTargetId}
        />
      </ScrollView>

      {/* ── Modals ─────────────────────────────────────────────────────────── */}
      <PointsAwardModal
        visible={showPointsModal}
        flowState={flowState}
        players={players}
        onAwardPoints={handleAwardPoints}
        onWrongAnswer={handleWrongAnswer}
        onClose={() => setShowPointsModal(false)}
        stopBlastActive={stopBlastActive}
        stopBlastHolderId={stopBlastHolderId}
        duelActive={duelActive}
        duelPlayer1Id={duelPlayer1Id}
        duelPlayer2Id={duelPlayer2Id}
      />

      <BettingModal
        visible={showBettingModal}
        onClose={() => setShowBettingModal(false)}
        players={players}
        currentCard={
          flowState.currentRound
            ? { roundNumber: flowState.currentRound.number }
            : null
        }
        onPlaceBet={handlePlaceBet}
        onConfirmBets={handleConfirmBets}
      />

      <AllianceModal
        visible={showAllianceModal}
        lockedPlayerId={allianceLockedPlayerId}
        onClose={() => {
          if (backstageBusy) return;
          setShowAllianceModal(false);
          setAllianceLockedPlayerId(null);
        }}
        onDeclare={
          pendingBackstageCard?.cardType === 'ALLIANCE'
            ? async (player1Id, player2Id) => {
                if (backstageBusy) return;
                setBackstageBusy(true);
                try {
                  const response = await gameSessionService.applyReactionCard({
                    sourcePlayerId: getBackendPlayerId(player1Id, players, playerIdMap),
                    cardType: 'ALLIANCE',
                    targetPlayerId: getBackendPlayerId(player2Id, players, playerIdMap),
                    idempotencyKey: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                  });
                  if (!response?.success) throw new Error(response?.error || 'No se pudo crear la alianza');
                  syncCanonicalResponse(response);
                  setShowAllianceModal(false);
                  setAllianceLockedPlayerId(null);
                  if (useGameStore.getState().pendingBackstageCard?.cardType === 'ALLIANCE') {
                    setPendingBackstageCard(null);
                    setShowBackstageModal(false);
                    advanceToNextTurn();
                  }
                } catch (error) {
                              if (useGameStore.getState().pendingBackstageCard?.cardType === 'ALLIANCE') {
                    setPendingBackstageCard(null);
                    setShowBackstageModal(false);
                  }
                  setShowAllianceModal(false);
                  setAllianceLockedPlayerId(null);
                  showError(t('common.error'), t('common.tryAgain'));
                  await reconcileCanonicalScores();
                } finally {
                  setBackstageBusy(false);
                }
              }
            : undefined
        }
        onDissolve={async (allianceId) => {
          try {
            const response = await gameSessionService.dissolveAlliance(allianceId);
            if (!response?.success) throw new Error(response?.error || 'No se pudo disolver la alianza');
            syncCanonicalResponse(response);
          } catch (error) {
            showError(t('common.error'), t('common.tryAgain'));
            await reconcileCanonicalScores();
          }
        }}
      />

      <FeaturingModal
        visible={showFeaturingModal}
        portadorId={featuringPortadorId ?? ''}
        portadorName={
          players.find((p) => p.id === featuringPortadorId)?.name ?? ''
        }
        players={players}
        committedPlayerIds={committedFeaturingIds}
        onSelectPartner={handleFeaturingPartnerSelected}
        onClose={closeFeaturingModal}
      />

      <RecordDealModal
        visible={showRecordDealModal}
        ownerId={recordDealOwnerId ?? ''}
        ownerName={players.find((p) => p.id === recordDealOwnerId)?.name ?? ''}
        players={players}
        committedPlayerIds={[]}
        onSelectTarget={async (targetId) => {
          if (!recordDealOwnerId) return;
          const ownerId = recordDealOwnerId;
          try {
            await handleServerRecordDeal(ownerId, targetId);
            setShowRecordDealModal(false);
            setRecordDealOwnerId(null);
          } catch {
            // handleServerRecordDeal already shows error
          }
        }}
        onClose={() => {
          setShowRecordDealModal(false);
          setRecordDealOwnerId(null);
        }}
      />

      <GameEndModal
        visible={showGameEndModal}
        players={players as any}
        awards={awards}
        gameTimeElapsed={1200 - timeLeft}
        totalRounds={round}
        onNewGame={handleNewGame}
        onBackToMenu={handleBackToMenu}
      />

      <ComboNotification
        visible={comboFlowState.showNotification}
        onClose={handleComboNotificationClose}
        comboDescription={comboFlowState.comboDescription || ''}
      />

      <PowerCardScanModal
        visible={comboFlowState.showScanner && !!comboFlowState.playerId}
        onClose={handlePowerCardScanClose}
        onCardScanned={handlePowerCardScanned}
        playerName={comboFlowState.playerName || ''}
      />

      <PowerCardRewardModal
        visible={comboFlowState.showReward && !!comboFlowState.cardAwarded}
        onConfirm={handlePowerCardRewardConfirm}
        playerName={comboFlowState.playerName || ''}
        card={comboFlowState.cardAwarded}
      />

      <LossStreakModal
        notice={showBSide ? bSideNotices[0] : undefined}
        onClose={() => setBSideNotices((queue) => queue.slice(1))}
      />

      <DuelModal
        visible={showDuelModal}
        challengerId={duelChallengerId ?? ''}
        challengerName={
          players.find((p) => p.id === duelChallengerId)?.name ?? ''
        }
        players={players}
        onSelectOpponent={handleDuelOpponentSelected}
        onClose={() => {
          const wasBackstageSelection =
            useGameStore.getState().pendingBackstageCard?.cardType === 'DUEL';
          closeDuelModal();
          // Desde el backstage no se puede rechazar: su modal vuelve a abrirse.
          // Desde el tablero, seguimos para no dejar la partida parada.
          if (!wasBackstageSelection) advanceToNextTurnWithBackstage();
        }}
      />

      <ReactionCardPickerModal
        visible={playMode !== 'digital' && reactionTarget !== null}
        targetPlayer={reactionTarget}
        disabledCards={reactionDisabledCards}
        hiddenCards={hiddenReactionCards}
        // Con empate en cabeza el servidor sortea: no adelantamos un nombre.
        leaderName={sortedPlayers[0]?.score !== sortedPlayers[1]?.score ? sortedPlayers[0]?.name : undefined}
        onSelect={handleReactionCard}
        onClose={() => setReactionTarget(null)}
      />

      <ReactionCoverModal
        event={reactionCover}
        players={players.map(({ id, name }) => ({ id: playerIdMap[id] ?? id, name }))}
        onContinue={() => setReactionCover(null)}
      />

      <BackstageModal
        visible={showBackstageModal && pendingBackstageCard !== null && !landingEvent}
        card={pendingBackstageCard}
        cityName={pendingBackstageCityName}
        playMode={playMode}
        playerNames={backstagePlayerNames}
        unavailableReason={backstageUnavailableReason}
        onContinue={handleBackstageUse}
      />

      <BackstageTargetModal
        visible={backstageTargetType !== null && pendingBackstageCard !== null}
        cardType={backstageTargetType ?? 'COPYRIGHTS'}
        sourcePlayerId={
          pendingBackstageCard
            ? Object.keys(playerIdMap).find(
                (id) => playerIdMap[id] === pendingBackstageCard.playerId,
              ) ?? ''
            : ''
        }
        players={players}
        onSelectTarget={handleBackstageTargetSelect}
        onClose={() => setBackstageTargetType(null)}
      />

      <Modal visible={showKickoff} transparent animationType='fade' onRequestClose={dismissKickoff}>
        <View style={kickoffStyles.overlay}>
          <Glass solid style={kickoffStyles.card}>
            <View style={kickoffStyles.vinyl}><Vinyl size={170} playing /></View>
            <Text style={kickoffStyles.title}>{t('game.kickoff.title')}</Text>
            {['start', 'goal', 'rule', 'hype'].map((line) => (
              <Text key={line} style={kickoffStyles.text}>{t(`game.kickoff.${line}`)}</Text>
            ))}
            <GlassButton primary label={t('game.kickoff.cta')} onPress={dismissKickoff} />
          </Glass>
        </View>
      </Modal>

      <TourLandingModal
        visible={landingEvent !== null && !comboFlowState.isActive && !showBackstageModal}
        event={landingEvent}
        hideMechanic={
          players.length < 3 && landingEvent?.tile.tileType === 'rival_band'
        }
        onContinue={handleTourLandingContinue}
        cityDecisionPending={landingCityDecisionPending}
        hypeLevel={landingPlayer?.hype ?? 0}
        hypeRewards={hypeRewards}
        onResolveCityDecision={handleResolveCityDecision}
        cityDecisionBusy={cityDecisionBusy}
        cityDecisionError={cityDecisionError}
/>

      <CityHistoryModal
        visible={showCityHistory}
        onClose={handleCloseCityHistory}
        playerId={selectedPlayerId}
      />
    </View>
  );
}

const kickoffStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: theme.scrim, justifyContent: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 420, alignSelf: 'center', gap: 12 },
  vinyl: { alignItems: 'center', marginVertical: -12 },
  title: { color: theme.ink, fontSize: 28, fontWeight: '700' },
  text: { color: theme.mist, fontSize: 15, lineHeight: 22 },
});
