import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { View, ScrollView, StatusBar, Modal, Text, TouchableOpacity, Alert } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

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
import { useRealtimeRoom } from '@/hooks/useRealtimeRoom';
import { RealtimeRoomBadge } from '@/components/game/RealtimeRoomBadge';
import { soundEffects } from '@/services/SoundEffectsService';
import { useGameStore } from '@/store/gameStore';
import { useTranslation } from 'react-i18next';

// Constants & Utils
import { REPRODUCTION_TIME_LIMIT } from '@/constants/TrackConfig';
import { SCORE_TO_WIN } from '@/constants/Points';
import { buildPlayerIdMap, getBackendPlayerId } from '@/utils/game/gameHelpers';
import { REACTION_CARDS, ReactionCardType } from '@/constants/ReactionCard';

// Screens
import GameSetupScreen from './setup-game';
import CityHistoryModal from '@/components/modal/CityHistoryModal';
import TourLandingModal from '@/components/modal/TourLandingModal';
import { MechanicTrigger } from '@/types/worldTour.types';
import { TILE_MECHANICS } from '@/constants/worldTour';

const PARTNER_REQUIRED_CARDS: ReactionCardType[] = ['FEATURING', 'DUEL', 'ALLIANCE', 'RECORD_DEAL'];

export default function GameScreen() {
  const { t } = useTranslation();
  const realtime = useRealtimeRoom(!!gameSessionService.getPendingRoomCode());
  const [showStreamingPlayers, setShowStreamingPlayers] = useState(false);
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
  const [selectedAnswerPlayerId, setSelectedAnswerPlayerId] = useState<string | null>(null);

  const [cityDecisionBusy, setCityDecisionBusy] = useState(false);
  const [cityDecisionError, setCityDecisionError] = useState<string | null>(null);
  const selectedPlayerId = showCityHistory ? players[0]?.id : undefined;
  const handleCloseCityHistory = useCallback(() => setShowCityHistory(false), []);
  const handleOpenCityHistory = useCallback(() => setShowCityHistory(true), []);

  // ── Game Flow ──────────────────────────────────────────────────────────────
  const {
    flowState,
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
      showError('Error', 'No se pudo sincronizar el estado con el servidor.');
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
  }, [playerIdMap]);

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
      const message = error instanceof Error ? error.message : 'No se pudo aplicar FEATURING';
      if (useGameStore.getState().pendingBackstageCard?.cardType === 'FEATURING') {
        setPendingBackstageCard(null);
        setShowBackstageModal(false);
      }
      showError('Error', message);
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
      const message = error instanceof Error ? error.message : 'No se pudo aplicar RECORD DEAL';
      if (useGameStore.getState().pendingBackstageCard?.cardType === 'RECORD_DEAL') {
        setPendingBackstageCard(null);
        setShowBackstageModal(false);
      }
      showError('Error', message);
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
      const message = error instanceof Error ? error.message : 'No se pudo aplicar DUEL';
      const wasBackstageDuel =
        useGameStore.getState().pendingBackstageCard?.cardType === 'DUEL';
      if (wasBackstageDuel) {
        setPendingBackstageCard(null);
        setShowBackstageModal(false);
      }
      showError('Error', message);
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
    bSideNotification,
    setBSideNotification,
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

  const canShowBSideNotification =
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
        try {
          await gameSessionService.discardBackstageCard(pending.playerId);
        } catch (error) {
          console.error('❌ Failed to discard pending backstage before next round:', error);
          showError(t('gameScreen.initErrorTitle'), t('gameScreen.discardBackstageError'));
          return;
        }
        // Only clear local backstage state after backend confirmed discard.
        setPendingBackstageCard(null);
        setShowBackstageModal(false);
        setBackstageTargetType(null);
      }
      const success = await nextRound();
      if (success && flowState.currentRound) {
        showInfo(
          t('gameScreen.newRoundTitle'),
          t('gameScreen.newRoundMessage', {
            number: flowState.currentRound.number,
            type: String(flowState.currentRound.question.type).toUpperCase(),
          }),
        );
      }
    } finally {
      isNextRoundBusyRef.current = false;
    }
  }, [nextRound, flowState.currentRound, showInfo, showError, setPendingBackstageCard, t]);

  const handleNewGame = useCallback(async () => {
    try {
      await gameSessionService.clearCurrentSession();
    } catch (error) {
      console.error('Could not clear the saved session:', error);
      showError(t('gameScreen.initErrorTitle'), t('gameScreen.savedSessionDeleteError'));
      return;
    }

    setShowGameEndModal(false);
    setGameActive(false);
    setGameStarted(false);
    gameInitializedRef.current = false; // Reset ref for new game
    soundEffects.dispose();
    createNewGame();
  }, [setShowGameEndModal, setGameActive, createNewGame, showError, t]);

  const handleBackToMenu = useCallback(async () => {
    try {
      await gameSessionService.clearCurrentSession();
    } catch (error) {
      console.error('Could not clear the saved session:', error);
      showError(t('gameScreen.initErrorTitle'), t('gameScreen.savedSessionDeleteError'));
      return;
    }

    setShowGameEndModal(false);
    setGameActive(false);
    setGameStarted(false);
    createNewGame();
  }, [setShowGameEndModal, setGameActive, createNewGame, showError, t]);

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
          showError(t('gameScreen.initErrorTitle'), result.message || t('gameScreen.cardActivateError'));
        }
      } catch (error: any) {
        console.error('❌ Error using power card:', error);
        showError(
          t('gameScreen.initErrorTitle'),
          error.message || t('gameScreen.powerCardUseError'),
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
                error instanceof Error ? error.message : t('gameScreen.doublePlatinumError'),
              );
            }
            advanceToNextTurnWithBackstage();
            break;
          default:
            advanceToNextTurnWithBackstage();
        }
      } catch (e: any) {
        setCityDecisionError(e?.message || t('errors.generic', { defaultValue: 'Error' }));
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
              error instanceof Error
                ? error.message
                : t('gameScreen.doublePlatinumError'),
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

        if (cardType === 'CHARITY_SHOW' && response.event) {
          if (response.event.noEffect) {
            const reason =
              response.event.reason === 'LEADER_NO_POINTS'
                ? t('backstage.noEffect.CHARITY_SHOW_LEADER')
                : t('backstage.noEffect.CHARITY_SHOW_RECIPIENT');
            showInfo('🎸 Charity Show', reason);
          } else {
            const tiedNote = response.event.tiedRecipients > 1 ? ` (sorteado entre ${response.event.tiedRecipients})` : '';
            showSuccess('🎸 Charity Show', `${response.event.leaderName} le regaló 1 pt a ${response.event.recipientName}${tiedNote}`);
          }
        }

        // Feedback visible con nombres reales: sin él, ROYALTIES y COPYRIGHTS
        // parecía que "no hacían nada".
        if (cardType === 'ROYALTIES' && response.event) {
          if (response.event.noEffect) {
            showInfo('💰 Royalties', t('backstage.noEffect.ROYALTIES'));
          } else {
            const holderName = players.find((p) => p.id === playerId)?.name ?? '';
            const leaderName =
              players.find((p) => playerIdMap[p.id] === response.event.leaderId)?.name ??
              t('backstage.effectLeaderFallback');
            showSuccess(
              '💰 Royalties',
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
              '©️ Copyrights',
              t('backstage.copyrightsApplied', {
                holder: holderName,
                amount: response.event.deduction,
                target: targetName,
              }),
            );
          } else {
            showInfo('©️ Copyrights', t('backstage.noEffect.COPYRIGHTS'));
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
        showError(
          'Error',
          error instanceof Error
            ? error.message
            : 'No se pudo aplicar la Reaction Card en el servidor.',
        );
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
      showError('Error', 'No se pudo identificar el jugador del Backstage');
      return;
    }

    // Con 2 jugadores no hay compañero para FEATURING/DUEL/ALLIANCE.
    // Cancelar la carta y avanzar de ronda en lugar de abrir un modal que
    // dejaría la app bloqueada esperando una selección imposible. DUEL y
    // ALLIANCE ni se ofrecen: se descartan sin aviso rojo.
    if (PARTNER_REQUIRED_CARDS.includes(pendingBackstageCard.cardType) && players.length < 3) {
      setBackstageBusy(true);
      try {
        await gameSessionService.discardBackstageCard(pendingBackstageCard.playerId);
        useGameStore.getState().setPendingBackstageCard(null);
        setShowBackstageModal(false);
        setBackstageTargetType(null);
        if (
          pendingBackstageCard.cardType !== 'DUEL' &&
          pendingBackstageCard.cardType !== 'ALLIANCE'
        ) {
          showError(
            t('backstage.partnerRequiredTitle', { card: pendingBackstageCard.cardType }),
            t('backstage.partnerRequiredMessage'),
          );
        }
        advanceToNextTurn();
      } catch (error) {
        console.error('❌ Failed to discard unplayable backstage card:', error);
        showError('Error', 'No se pudo cancelar la carta del Backstage');
      } finally {
        setBackstageBusy(false);
      }
      return;
    }

    // COPYRIGHTS es automático: el server lo aplica al ganador de la ronda anterior.
    // (Si en el futuro hay cartas que requieran elegir objetivo manual, reactivar este flujo.)
    const needsTarget = false;
    if (needsTarget) {
      setShowBackstageModal(false);
      setBackstageTargetType(pendingBackstageCard.cardType);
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
  }, [pendingBackstageCard, backstageBusy, playerIdMap, handleReactionCard, showError]);

  const cancelPendingBackstageSelection = useCallback(
    async (expectedType: ReactionCardType) => {
      const pending = useGameStore.getState().pendingBackstageCard;
      if (!pending || pending.cardType !== expectedType) return;
      setBackstageBusy(true);
      try {
        await gameSessionService.discardBackstageCard(pending.playerId);
        // Only clear/advance after backend confirmed discard.
        setPendingBackstageCard(null);
        setShowBackstageModal(false);
        setBackstageTargetType(null);
        advanceToNextTurn();
      } catch (error) {
        console.error('❌ Backstage cancel discard failed:', error);
        showError('Error', 'No se pudo descartar la carta backstage. Intenta de nuevo.');
      } finally {
        setBackstageBusy(false);
      }
    },
    [setPendingBackstageCard, advanceToNextTurn, showError],
  );

  const handleBackstageTargetSelect = useCallback(
    async (targetLocalId: string) => {
      if (!pendingBackstageCard || !backstageTargetType || backstageBusy) return;
      const localPlayerId = Object.keys(playerIdMap).find(
        (localId) => playerIdMap[localId] === pendingBackstageCard.playerId,
      );
      if (!localPlayerId) {
        showError('Error', 'No se pudo identificar el jugador del Backstage');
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

  const handleBackstageTargetCancel = useCallback(async () => {
    if (backstageTargetType) {
      await cancelPendingBackstageSelection(backstageTargetType);
      setBackstageTargetType(null);
    }
  }, [backstageTargetType, cancelPendingBackstageSelection]);


  const handleBackstageDiscard = useCallback(async () => {
    if (!pendingBackstageCard || backstageBusy) return;
    setBackstageBusy(true);
    try {
      await gameSessionService.discardBackstageCard(pendingBackstageCard.playerId);
      setPendingBackstageCard(null);
      setShowBackstageModal(false);
      setBackstageTargetType(null);
      advanceToNextTurn();
    } catch (error) {
      console.error('❌ Backstage discard failed:', error);
      showError(
        'Error',
        error instanceof Error ? error.message : 'No se pudo descartar la carta',
      );
    } finally {
      setBackstageBusy(false);
    }
  }, [
    pendingBackstageCard,
    backstageBusy,
    setPendingBackstageCard,
    advanceToNextTurn,
    showError,
  ]);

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
  const isStreamingMode = !!gameSessionService.getPendingRoomCode();

  if (isStreamingMode) {
    const st = realtime.publicState;
    const q = st?.currentRound?.question;
    const opts = q?.options || [];
    const stPlayers = st?.players || players.map((p:any)=>({id:p.id,name:p.name,score:p.score}));
    const activePlayerId = selectedAnswerPlayerId || stPlayers[0]?.id || null;
    const activePlayer = stPlayers.find((p:any) => p.id === activePlayerId) || stPlayers[0] || null;
    const myAnswer = realtime.lastAnswer;
    const myAnswerIsMine = !!myAnswer && myAnswer.playerId === activePlayer?.id;
    const roundResolved = !!myAnswer?.roundResolved;
    const isBettingRound = (st as any)?.currentRound?.status === 'betting';
    const roundBets = (((st as any)?.currentRound?.bets) || {}) as Record<string, { tokenValue?: number }>;
    const betDecisions = stPlayers.filter((p:any) => roundBets[p.id] !== undefined).length;
    const roundAnswers = (((st as any)?.currentRound?.answers) || {}) as Record<string, any>;
    const myRoundAnswer = activePlayer?.id ? roundAnswers[activePlayer.id] : null;
    const answeredCount = Object.keys(roundAnswers).length;
    const pendingAnswerCount = Math.max(0, stPlayers.length - answeredCount);
    const canAnswer = !!q && opts.length > 0 && !!activePlayer?.id && !roundResolved && !myRoundAnswer;

    return (
      <View style={styles.container}>
        <StatusBar barStyle='light-content' />
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          <Text style={{ color:'#fff', fontSize:30, fontWeight:'900', marginBottom:4 }}>HITBACK</Text>
          <Text style={{ color:'#C084FC', fontSize:14, fontWeight:'700', marginBottom:10 }}>CONTROL STREAMING</Text>

          <View style={{ flexDirection:'row', gap:8, marginBottom:12, flexWrap:'wrap' }}>
            <View style={{ backgroundColor: realtime.connected ? '#14532D' : '#3F3F46', paddingVertical:8, paddingHorizontal:12, borderRadius:999 }}>
              <Text style={{ color:'#fff', fontWeight:'700' }}>{realtime.connected ? '🟢 Conectado' : '⚪ Desconectado'}</Text>
            </View>
            <View style={{ backgroundColor:'#1E1B4B', paddingVertical:8, paddingHorizontal:12, borderRadius:999 }}>
              <Text style={{ color:'#E9D5FF', fontWeight:'700' }}>Sala {realtime.roomCode || gameSessionService.getPendingRoomCode() || '-'}</Text>
            </View>
          </View>

          <View style={{ backgroundColor:'#111827', borderRadius:16, padding:14, borderWidth:1, borderColor:'#2A335A', marginBottom:12 }}>
            <Text style={{ color:'#9CA3AF', marginBottom:10, fontWeight:'700' }}>CONTROL DE TV</Text>
            <View style={{ flexDirection:'row', gap:8, flexWrap:'wrap' }}>
              {st?.sessionId && st?.status !== 'playing' && (
                <TouchableOpacity style={{ backgroundColor:'#6366F1', paddingVertical:12, paddingHorizontal:14, borderRadius:12 }} onPress={async () => {
                  const ack = await realtime.emitGm('gm:start_game');
                  if (!ack?.success) Alert.alert('No se pudo iniciar', ack?.error?.message || 'Reconecta el GM a la sala');
                }}>
                  <Text style={{ color:'#fff', fontWeight:'800' }}>▶ Iniciar juego</Text>
                </TouchableOpacity>
              )}
              {(st as any)?.pendingCityDecision && <Text style={{ color:'#FCD34D', fontWeight:'700', alignSelf:'center' }}>Resuelve la decisión de ciudad primero</Text>}
              <TouchableOpacity style={{ backgroundColor:'#334155', paddingVertical:12, paddingHorizontal:14, borderRadius:12 }} onPress={() => setShowStreamingPlayers(v=>!v)}>
                <Text style={{ color:'#fff', fontWeight:'700' }}>👥 Sala</Text>
              </TouchableOpacity>
              {st?.currentRound?.track?.audioUrl && !isBettingRound && (
                <TouchableOpacity style={{ backgroundColor:'#0F766E', paddingVertical:12, paddingHorizontal:14, borderRadius:12 }} onPress={() => realtime.emitGm('gm:play_audio')}>
                  <Text style={{ color:'#fff', fontWeight:'800' }}>🔊 Reproducir audio</Text>
                </TouchableOpacity>
              )}
              {!st?.sessionId && <Text style={{ color:'#9CA3AF' }}>Esperando sesión vinculada...</Text>}
              {st?.status === 'playing' && st?.currentRound && !realtime.lastAnswer?.roundResolved && !isBettingRound && <Text style={{ color:'#FCD34D', fontWeight:'700', alignSelf:'center' }}>Ronda en curso</Text>}
            </View>
          </View>

          {realtime.error ? <View style={{ backgroundColor:'#3F1D2E', borderColor:'#FB7185', borderWidth:1, padding:12, borderRadius:12, marginBottom:12 }}><Text style={{ color:'#FDA4AF' }}>{realtime.error}</Text></View> : null}


          {showStreamingPlayers && (
          <View style={{ backgroundColor:'#151B31', borderRadius:16, padding:14, borderWidth:1, borderColor:'#2A335A', marginBottom:12 }}>
            <View style={{ flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
              <Text style={{ color:'#9CA3AF', fontWeight:'700' }}>JUGADORES (sala)</Text>
              <TouchableOpacity onPress={() => setShowStreamingPlayers(false)}><Text style={{ color:'#9CA3AF' }}>Cerrar</Text></TouchableOpacity>
            </View>
            {stPlayers.map((p:any) => {
              const presenceP = realtime.presence?.players?.find((rp:any) => rp.playerId === p.id);
              const connected = !!presenceP?.connected || !!p.connected;
              return (
                <View key={p.id} style={{ flexDirection:'row', alignItems:'center', justifyContent:'space-between', paddingVertical:8, borderBottomWidth:1, borderBottomColor:'#232B4A' }}>
                  <View style={{ flex:1, paddingRight:8 }}>
                    <Text style={{ color:'#fff', fontWeight:'700' }}>{p.name}</Text>
                    <Text style={{ color:'#9CA3AF', fontSize:12 }}>{connected ? '🟢 conectado' : '⚪ desconectado'} · {p.score ?? 0} fans · pos {p.boardPosition ?? 0}</Text>
                  </View>
                  <TouchableOpacity
                    style={{ backgroundColor:'#3B2740', paddingVertical:8, paddingHorizontal:10, borderRadius:10, borderWidth:1, borderColor:'#7C3A5A' }}
                    onPress={() => {
                      Alert.alert('Liberar asiento', `¿Liberar a ${p.name}? Podrá volver a elegir su nombre desde el link.`, [
                        { text: 'Cancelar', style: 'cancel' },
                        { text: 'Liberar', style: 'destructive', onPress: async () => { await realtime.emitGm('gm:release_player', { playerId: p.id }); } },
                      ]);
                    }}
                  >
                    <Text style={{ color:'#FBCFE8', fontWeight:'700', fontSize:12 }}>Liberar</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
            {stPlayers.length === 0 && <Text style={{ color:'#9CA3AF' }}>Aún no hay jugadores en la sesión.</Text>}
          </View>
          )}

          {(st as any)?.backstageCard && (
            <View style={{ backgroundColor:'#2A1A10', borderRadius:16, padding:16, borderWidth:1, borderColor:'#F59E0B', marginBottom:12 }}>
              <Text style={{ color:'#FCD34D', marginBottom:8, fontWeight:'800' }}>🎟️ BACKSTAGE CARD</Text>
              <Text style={{ color:'#fff', fontSize:22, fontWeight:'900', marginBottom:6 }}>{(st as any).backstageCard.cardType}</Text>
              <Text style={{ color:'#CBD5E1', marginBottom:12 }}>
                Para: {stPlayers.find((p:any)=>p.id===(st as any).backstageCard.playerId)?.name || (st as any).backstageCard.playerId} · pos {(st as any).backstageCard.position}
              </Text>
              <View style={{ flexDirection:'row', gap:10, flexWrap:'wrap' }}>
                <TouchableOpacity
                  style={{ backgroundColor:'#B45309', paddingVertical:12, paddingHorizontal:14, borderRadius:12 }}
                  onPress={async () => {
                    const bc = (st as any).backstageCard;
                    if (!bc) return;
                    try {
                      // Simple apply: no-target cards work directly; targeted cards need manual handling for now.
                      const needsTarget = ['DUEL','FEATURING','ALLIANCE','RECORD_DEAL','COPYRIGHTS','CHARITY_SHOW'].includes(String(bc.cardType));
                      if (needsTarget) {
                        const candidates = stPlayers.filter((p:any) => p.id !== bc.playerId);
                        if (candidates.length === 0) {
                          Alert.alert('Sin objetivo', 'No hay otro jugador para esta carta.');
                          return;
                        }
                        Alert.alert('Elegir objetivo', `Carta ${bc.cardType}: elige el jugador objetivo`, [
                          ...candidates.map((p:any) => ({ text: p.name, onPress: async () => {
                            const res = await gameSessionService.applyReactionCard({ sourcePlayerId: bc.playerId, cardType: bc.cardType, targetPlayerId: p.id });
                            if (!res?.success) Alert.alert('No se pudo usar', res?.error || 'Error');
                          }})),
                          { text: 'Cancelar', style: 'cancel' as const },
                        ]);
                        return;
                      }
                      const res = await gameSessionService.applyReactionCard({ sourcePlayerId: bc.playerId, cardType: bc.cardType });
                      if (!res?.success) Alert.alert('No se pudo usar', res?.error || 'Error');
                    } catch (e:any) {
                      Alert.alert('Error', e?.message || 'No se pudo usar la carta');
                    }
                  }}
                >
                  <Text style={{ color:'#fff', fontWeight:'800' }}>Usar carta</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ backgroundColor:'#475569', paddingVertical:12, paddingHorizontal:14, borderRadius:12 }}
                  onPress={async () => {
                    const bc = (st as any).backstageCard;
                    if (!bc) return;
                    try {
                      const res = await gameSessionService.discardBackstageCard(bc.playerId);
                      if (!res?.success) Alert.alert('No se pudo descartar', res?.error || 'Error');
                    } catch (e:any) {
                      Alert.alert('Error', e?.message || 'No se pudo descartar');
                    }
                  }}
                >
                  <Text style={{ color:'#fff', fontWeight:'800' }}>Descartar</Text>
                </TouchableOpacity>
              </View>
              <Text style={{ color:'#9CA3AF', marginTop:10, fontSize:12 }}>Debes usar o descartar antes de continuar.</Text>
            </View>
          )}

          {(st as any)?.pendingCityDecision && (
            <View style={{ backgroundColor:'#2A1A4A', borderRadius:16, padding:16, borderWidth:1, borderColor:'#8B5CF6', marginBottom:12 }}>
              <Text style={{ color:'#D8B4FE', marginBottom:8, fontWeight:'800' }}>DECISIÓN DE CIUDAD</Text>
              <Text style={{ color:'#fff', fontSize:20, fontWeight:'900', marginBottom:6 }}>
                {st?.players?.find((p:any)=>p.id===(st as any).pendingCityDecision?.playerId)?.name || 'Jugador'} llegó a una ciudad
              </Text>
              <Text style={{ color:'#CBD5E1', marginBottom:14 }}>Elige qué hacer con su hype.</Text>
              <View style={{ flexDirection:'row', gap:10 }}>
                <TouchableOpacity
                  style={{ flex:1, backgroundColor:'#2563EB', paddingVertical:14, borderRadius:12, alignItems:'center' }}
                  onPress={async () => {
                    const d = (st as any).pendingCityDecision;
                    if (!d) return;
                    try { await gameSessionService.submitCityDecision({ playerId: d.playerId, position: d.position, choice: 'teaser' }); }
                    catch (e:any) { Alert.alert('Error', e?.message || 'No se pudo enviar la decisión'); }
                  }}
                >
                  <Text style={{ color:'#fff', fontWeight:'900' }}>📣 Teaser</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ flex:1, backgroundColor:'#D97706', paddingVertical:14, borderRadius:12, alignItems:'center' }}
                  onPress={async () => {
                    const d = (st as any).pendingCityDecision;
                    if (!d) return;
                    try { await gameSessionService.submitCityDecision({ playerId: d.playerId, position: d.position, choice: 'release' }); }
                    catch (e:any) { Alert.alert('Error', e?.message || 'No se pudo enviar la decisión'); }
                  }}
                >
                  <Text style={{ color:'#fff', fontWeight:'900' }}>💿 Lanzar disco</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {myAnswer?.correct && myAnswer?.roundResolved && !(st as any)?.pendingCityDecision && !(st as any)?.backstageCard && (
            <View style={{ backgroundColor:'#1B1240', borderRadius:14, padding:12, borderWidth:1, borderColor:'#8B5CF6', marginBottom:12 }}>
              <Text style={{ color:'#D8B4FE', fontWeight:'800' }}>✅ {stPlayers.find((p:any)=>p.id===myAnswer.playerId)?.name || 'Jugador'} acertó y viajó a la ciudad. La TV muestra el venue automáticamente.</Text>
            </View>
          )}

          {!isBettingRound && st?.status === 'playing' && !(q && !roundResolved) && (
            <TouchableOpacity style={{ backgroundColor:'#F59E0B', paddingVertical:16, paddingHorizontal:16, borderRadius:14, marginBottom:12, alignItems:'center' }} onPress={async () => {
              const unresolved = !!st?.currentRound && st?.currentRound?.status !== 'resolved' && !realtime.lastAnswer?.roundResolved;
              if (unresolved) {
                realtime.setLastAnswer(null);
                await realtime.emitGm('gm:resolve', { winnerId: null });
                await realtime.emitGm('gm:next_round');
                return;
              }
              const hasPending = !!(st as any)?.pendingCityDecision || !!(st as any)?.backstageCard;
              if (hasPending) {
                Alert.alert(
                  'Hay algo pendiente',
                  (st as any)?.pendingCityDecision ? 'Resuelve la decisión de ciudad (Teaser/Lanzar disco) o usa "Continuar" dentro de ese panel.' : 'Usa o descarta la Backstage Card primero.',
                );
                return;
              }
              realtime.setLastAnswer(null);
              await realtime.emitGm('gm:next_round');
            }}>
              <Text style={{ color:'#111827', fontWeight:'900', fontSize:16 }}>⏭ CONTINUAR / SIGUIENTE RONDA</Text>
            </TouchableOpacity>
          )}

          {isBettingRound && (
            <View style={{ backgroundColor:'#151B31', borderRadius:16, padding:16, borderWidth:1, borderColor:'#6366F1', marginBottom:12 }}>
              <Text style={{ color:'#C7D2FE', marginBottom:6, fontWeight:'800' }}>SALA DE ESPERA · APUESTAS</Text>
              <Text style={{ color:'#9CA3AF', marginBottom:12 }}>Los jugadores eligen su token en el celular. Puedes empezar aunque falte alguien.</Text>
              <View style={{ gap:8, marginBottom:14 }}>
                {stPlayers.map((p:any) => {
                  const b = roundBets[p.id];
                  const decided = b !== undefined;
                  const label = !decided ? 'Pensando…' : (Number(b?.tokenValue) === 0 ? 'No apuesta' : `Apostó +${b?.tokenValue}`);
                  const availableTokens = Array.isArray(p.availableTokens) ? p.availableTokens : [1,2,3];
                  return (
                    <View key={p.id} style={{ paddingVertical:10, paddingHorizontal:12, borderRadius:12, backgroundColor: decided ? '#1E1B4B' : '#0F1530', borderWidth:1, borderColor: decided ? '#6366F1' : '#2A335A' }}>
                      <View style={{ flexDirection:'row', justifyContent:'space-between', alignItems:'center' }}>
                        <Text style={{ color:'#fff', fontWeight:'700' }}>{p.name}</Text>
                        <Text style={{ color: decided ? (Number(b?.tokenValue) === 0 ? '#CBD5E1' : '#86EFAC') : '#94A3B8', fontWeight:'800' }}>{label}</Text>
                      </View>
                      {!decided && (
                        <View style={{ flexDirection:'row', gap:8, marginTop:10, flexWrap:'wrap' }}>
                          {[1,2,3].map((tok) => {
                            const used = !availableTokens.includes(tok);
                            return (
                              <TouchableOpacity
                                key={tok}
                                disabled={used}
                                style={{ backgroundColor: used ? '#1F2937' : '#334155', paddingVertical:8, paddingHorizontal:12, borderRadius:10, opacity: used ? 0.4 : 1 }}
                                onPress={async () => {
                                  try {
                                    const res: any = await gameSessionService.placeBet(p.id, tok);
                                    if (res?.success === false) Alert.alert('No se pudo apostar', res?.error || 'Intenta de nuevo');
                                  } catch (e:any) {
                                    Alert.alert('No se pudo apostar', e?.message || 'Intenta de nuevo');
                                  }
                                }}
                              >
                                <Text style={{ color:'#fff', fontWeight:'800' }}>+{tok}</Text>
                              </TouchableOpacity>
                            );
                          })}
                          <TouchableOpacity
                            style={{ backgroundColor:'#475569', paddingVertical:8, paddingHorizontal:12, borderRadius:10 }}
                            onPress={async () => {
                              try {
                                const res: any = await gameSessionService.placeBet(p.id, 0);
                                if (res?.success === false) Alert.alert('No se pudo registrar', res?.error || 'Intenta de nuevo');
                              } catch (e:any) {
                                Alert.alert('No se pudo registrar', e?.message || 'Intenta de nuevo');
                              }
                            }}
                          >
                            <Text style={{ color:'#fff', fontWeight:'700' }}>No apuesta</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  );
                })}
                {stPlayers.length === 0 && <Text style={{ color:'#9CA3AF' }}>Sin jugadores.</Text>}
              </View>
              <Text style={{ color:'#E5E7EB', fontWeight:'800', marginBottom:10 }}>{betDecisions}/{stPlayers.length} listos</Text>
              <TouchableOpacity style={{ backgroundColor:'#22C55E', paddingVertical:16, paddingHorizontal:16, borderRadius:14, alignItems:'center' }} onPress={async () => {
                const ack = await realtime.emitGm('gm:start_round');
                if (!ack?.success) {
                  Alert.alert('No se pudo iniciar la ronda', ack?.error?.message || 'Intenta de nuevo');
                }
              }}>
                <Text style={{ color:'#052E16', fontWeight:'900', fontSize:16 }}>▶ EMPEZAR RONDA</Text>
              </TouchableOpacity>
            </View>
          )}

          {!q && !roundResolved && !isBettingRound && st?.status === 'playing' && (
            <View style={{ backgroundColor:'#151B31', borderRadius:16, padding:18, borderWidth:1, borderColor:'#2A335A', alignItems:'center' }}>
              <Text style={{ fontSize:28, marginBottom:6 }}>🎧</Text>
              <Text style={{ color:'#fff', fontWeight:'800', fontSize:18 }}>Listo para la siguiente ronda</Text>
              <Text style={{ color:'#9CA3AF', marginTop:4, textAlign:'center' }}>Pulsa “Siguiente ronda” arriba.</Text>
            </View>
          )}

          {q && !roundResolved && (
          <View style={{ backgroundColor:'#151B31', borderRadius:16, padding:16, borderWidth:1, borderColor:'#2A335A' }}>
            <Text style={{ color:'#9CA3AF', marginBottom:6, fontWeight:'700' }}>PREGUNTA</Text>
            <Text style={{ color:'#fff', fontSize:24, fontWeight:'900', marginBottom:14, lineHeight:30 }}>{q?.text}</Text>

            <Text style={{ color:'#93C5FD', marginBottom:10, fontWeight:'700' }}>Responde aquí (GM) o deja que los jugadores respondan desde su celular.</Text>
            {opts.length > 0 ? opts.map((opt:any) => {
              const isCorrectPick = !!myAnswer?.correct && myAnswer?.optionId === opt.id;
              const isWrongPick = !!myAnswer && !myAnswer.correct && myAnswer?.optionId === opt.id;
              const bg = isCorrectPick ? '#166534' : isWrongPick ? '#7F1D1D' : '#0F1530';
              const border = isCorrectPick ? '#4ADE80' : isWrongPick ? '#F87171' : '#2A335A';
              return (
                <TouchableOpacity
                  key={opt.id}
                  disabled={!canAnswer}
                  style={{ backgroundColor: bg, borderWidth:1, borderColor: border, padding:14, borderRadius:14, marginBottom:10, opacity: canAnswer ? 1 : 0.9 }}
                  onPress={async () => {
                    if (!stPlayers.length) return;
                    const gmPlayerId = (st as any)?.gmPlayerId || null;
                    const sendFor = async (pid: string) => {
                      const ack = await realtime.sendAnswer({ optionId: opt.id, playerId: pid });
                      if (!ack?.success) Alert.alert('No se pudo responder', ack?.error?.message || 'Intenta de nuevo');
                    };
                    // En streaming el GM responde como su jugador; si no hay gmPlayerId, permitir elegir.
                    if (gmPlayerId) { await sendFor(gmPlayerId); return; }
                    if (stPlayers.length === 1) { await sendFor(stPlayers[0].id); return; }
                    Alert.alert('¿Quién respondió?', 'Selecciona el jugador que respondió', [
                      ...stPlayers.map((p:any) => ({ text: p.name, onPress: () => { void sendFor(p.id); } })),
                      { text: 'Cancelar', style: 'cancel' as const },
                    ]);
                  }}
                >
                  <Text style={{ color:'#fff', fontSize:18, fontWeight:'800' }}>{opt.id}. {opt.text}</Text>
                </TouchableOpacity>
              );
            }) : (
              <View>
                <Text style={{ color:'#9CA3AF', marginBottom:10 }}>Ronda sin opciones (challenge/lyrics). Resuélvela manualmente:</Text>
                {stPlayers.length > 0 && (
                  <View style={{ gap:8 }}>
                    {stPlayers.map((p:any) => (
                      <TouchableOpacity key={p.id} style={{ backgroundColor:'#1E3A5F', padding:12, borderRadius:10, borderWidth:1, borderColor:'#3B82F6' }}
                        onPress={() => {
                          Alert.alert('Confirmar ganador', `¿${p.name} respondió correctamente?`, [
                            { text:'Cancelar', style:'cancel' },
                            { text:'Sí, ganó', onPress: async () => { await realtime.emitGm('gm:resolve', { winnerId: p.id }); } },
                          ]);
                        }}>
                        <Text style={{ color:'#fff', fontWeight:'700' }}>✅ {p.name} acertó</Text>
                      </TouchableOpacity>
                    ))}
                    <TouchableOpacity style={{ backgroundColor:'#3F1D2E', padding:12, borderRadius:10, borderWidth:1, borderColor:'#FB7185' }}
                      onPress={() => { void realtime.emitGm('gm:resolve', { winnerId: null }); }}>
                      <Text style={{ color:'#FDA4AF', fontWeight:'700' }}>Nadie acertó</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}

            <TouchableOpacity style={{ marginTop:8, backgroundColor:'#7F1D1D', paddingVertical:12, borderRadius:10, alignItems:'center' }} onPress={async () => {
              realtime.setLastAnswer(null);
              await realtime.emitGm('gm:resolve', { winnerId: null });
              await realtime.emitGm('gm:next_round');
            }}>
              <Text style={{ color:'#FCA5A5', fontWeight:'900' }}>⏭ Nadie acertó / Saltar ronda</Text>
            </TouchableOpacity>

            {myAnswer && !roundResolved ? (
              <View style={{ marginTop:8, padding:12, borderRadius:12, backgroundColor: myAnswer.correct ? '#052E1A' : '#3A0D12', borderWidth:1, borderColor: myAnswer.correct ? '#4ADE80' : '#F87171' }}>
                <Text style={{ color: myAnswer.correct ? '#86EFAC' : '#FCA5A5', fontWeight:'900', fontSize:16 }}>
                  {myAnswer.correct ? '✅ ¡Respuesta correcta!' : '❌ Respuesta incorrecta'}
                </Text>
                <Text style={{ color:'#F8FAFC', marginTop:4 }}>
                  {`${stPlayers.find((p:any)=>p.id===myAnswer.playerId)?.name || 'Jugador'} ${myAnswer.correct ? 'respondió bien.' : 'falló.'}`}
                </Text>
                <Text style={{ color:'#C7D2FE', marginTop:8, fontWeight:'800' }}>
                  {pendingAnswerCount > 0 ? `Faltan ${pendingAnswerCount} jugador(es) por responder...` : 'Todos respondieron. Procesando...'}
                </Text>
                {myRoundAnswer && <Text style={{ color:'#93C5FD', marginTop:6 }}>Ya respondiste. Espera a los demás.</Text>}
                <TouchableOpacity style={{ marginTop:10, backgroundColor:'#F59E0B', paddingVertical:12, borderRadius:10, alignItems:'center' }} onPress={async () => {
                  realtime.setLastAnswer(null);
                  if (st?.currentRound && st?.currentRound?.status !== 'resolved') {
                    await realtime.emitGm('gm:resolve', { winnerId: null });
                  }
                  await realtime.emitGm('gm:next_round');
                }}>
                  <Text style={{ color:'#111827', fontWeight:'900' }}>⏭ Cerrar ronda / Siguiente</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
          )}

          {roundResolved && (
            <View style={{ backgroundColor:'#052E1A', borderRadius:14, padding:14, borderWidth:1, borderColor:'#4ADE80' }}>
              <Text style={{ color:'#86EFAC', fontWeight:'900', fontSize:16 }}>✅ Ronda resuelta</Text>
              <Text style={{ color:'#F8FAFC', marginTop:4 }}>
                {myAnswer?.winnerId
                  ? `${stPlayers.find((p:any)=>p.id===myAnswer?.winnerId)?.name || 'Jugador'} acertó.`
                  : 'Nadie acertó esta ronda.'}
              </Text>
              <TouchableOpacity
                style={{ marginTop:12, backgroundColor:'#F59E0B', paddingVertical:14, borderRadius:12, alignItems:'center' }}
                onPress={async () => {
                  realtime.setLastAnswer(null);
                  const ack = await realtime.emitGm('gm:next_round');
                  if (!ack?.success) Alert.alert('No se pudo continuar', ack?.error?.message || 'Intenta de nuevo');
                }}
              >
                <Text style={{ color:'#111827', fontWeight:'900', fontSize:16 }}>⏭ Siguiente ronda</Text>
              </TouchableOpacity>
            </View>
          )}



          <Text style={{ color:'#6B7280', marginTop:14, fontSize:12, lineHeight:18 }}>
            La web muestra la música y el juego. Aquí solo eliges quién responde y tocas A, B o C.
          </Text>
        </ScrollView>
      </View>
    );
  }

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
        {playMode === 'digital' && (
          <RealtimeRoomBadge
            connected={realtime.connected}
            roomCode={realtime.roomCode}
            presence={realtime.presence}
            error={realtime.error}
          />
        )}

        {gamePot?.tokens > 0 && <GamePot tokens={gamePot.tokens} />}

        {flowState.audioPlaying &&
          flowState.audioUrl &&
          flowState.currentRound && (
            <AudioPlayer
              previewUrl={flowState.audioUrl}
              trackTitle={t('gameScreen.listen')}
              artist={`${flowState.currentRound.question.type.toUpperCase()}`}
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
          hasPlacedBet={flowState.hasPlacedBet}
          onStartBetting={handleStartBettingSafe}
          onSkipBetting={handleSkipBetting}
          showBettingButton={bettingButtonVisible}
          onReopenQuestion={() => setShowPointsModal(true)}
        />

        <PlayerScoreboard
          players={sortedPlayers}
          showDetailedStats={true}
          highlightWinner={sortedPlayers.some((p) => p.score >= SCORE_TO_WIN)}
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
            ? {
                roundNumber: flowState.currentRound.number,
                question: flowState.currentRound.question,
                track: {
                  title: flowState.currentRound.track.title || 'Canción actual',
                  artist: flowState.currentRound.track.artist || '',
                },
              }
            : null
        }
        onPlaceBet={handlePlaceBet}
        onSkipBetting={handleSkipBetting}
        onConfirmBets={handleConfirmBets}
      />

      <AllianceModal
        visible={showAllianceModal}
        lockedPlayerId={allianceLockedPlayerId}
        onClose={() => {
          if (backstageBusy) return;
          const wasBackstageSelection =
            useGameStore.getState().pendingBackstageCard?.cardType === 'ALLIANCE';
          setShowAllianceModal(false);
          setAllianceLockedPlayerId(null);
          if (wasBackstageSelection) {
            void cancelPendingBackstageSelection('ALLIANCE');
          }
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
                  const message = error instanceof Error ? error.message : 'No se pudo crear la alianza';
                  if (useGameStore.getState().pendingBackstageCard?.cardType === 'ALLIANCE') {
                    setPendingBackstageCard(null);
                    setShowBackstageModal(false);
                  }
                  setShowAllianceModal(false);
                  setAllianceLockedPlayerId(null);
                  showError('Error', message);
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
            showError('Error', error instanceof Error ? error.message : 'No se pudo disolver la alianza');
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
        onClose={() => {
          closeFeaturingModal();
          void cancelPendingBackstageSelection('FEATURING');
        }}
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
          void cancelPendingBackstageSelection('RECORD_DEAL');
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
        comboName={comboFlowState.comboName || ''}
        comboEmoji={comboFlowState.comboEmoji || '🔥'}
        comboDescription={comboFlowState.comboDescription || ''}
        playerName={comboFlowState.playerName || ''}
      />

      <PowerCardScanModal
        visible={comboFlowState.showScanner && !!comboFlowState.playerId}
        onClose={handlePowerCardScanClose}
        onCardScanned={handlePowerCardScanned}
        playerName={comboFlowState.playerName || ''}
        comboType={comboFlowState.comboName || ''}
      />

      <PowerCardRewardModal
        visible={comboFlowState.showReward && !!comboFlowState.cardAwarded}
        onConfirm={handlePowerCardRewardConfirm}
        playerName={comboFlowState.playerName || ''}
        card={comboFlowState.cardAwarded}
      />

      <LossStreakModal
        visible={Boolean(
          bSideNotification?.visible && canShowBSideNotification,
        )}
        playerNames={bSideNotification?.playerNames ?? []}
        onClose={() => setBSideNotification(null)}
        playMode={playMode}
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
          if (wasBackstageSelection) {
            void cancelPendingBackstageSelection('DUEL');
          } else {
            // DUEL was triggered by a board landing; don't leave the game stuck.
            advanceToNextTurnWithBackstage();
          }
        }}
      />

      <ReactionCardPickerModal
        visible={playMode !== 'digital' && reactionTarget !== null}
        targetPlayer={reactionTarget}
        disabledCards={reactionDisabledCards}
        hiddenCards={hiddenReactionCards}
        leaderName={sortedPlayers[0]?.name}
        onSelect={handleReactionCard}
        onClose={() => setReactionTarget(null)}
      />

      <BackstageModal
        visible={showBackstageModal && pendingBackstageCard !== null && !landingEvent}
        card={pendingBackstageCard}
        cityName={pendingBackstageCityName}
        playMode={playMode}
        playerNames={backstagePlayerNames}
        unavailableReason={backstageUnavailableReason}
        onUse={handleBackstageUse}
        onDiscard={handleBackstageDiscard}
      />

      <BackstageTargetModal
        visible={backstageTargetType !== null && pendingBackstageCard !== null}
        cardType={backstageTargetType ?? 'COPYRIGHTS'}
        cardLabel={
          REACTION_CARDS.find((c) => c.type === backstageTargetType)?.label ??
          backstageTargetType ??
          ''
        }
        cardEmoji={
          REACTION_CARDS.find((c) => c.type === backstageTargetType)?.emoji ?? '•'
        }
        sourcePlayerId={
          pendingBackstageCard
            ? Object.keys(playerIdMap).find(
                (id) => playerIdMap[id] === pendingBackstageCard.playerId,
              ) ?? ''
            : ''
        }
        players={players}
        onSelectTarget={handleBackstageTargetSelect}
        onClose={() => void handleBackstageTargetCancel()}
      />

      <Modal visible={showKickoff} transparent animationType="fade" onRequestClose={dismissKickoff}>
        <View style={{ flex: 1, backgroundColor: 'rgba(2,6,23,0.82)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <View style={{ width: '100%', maxWidth: 420, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(167,139,250,0.35)', backgroundColor: '#0F172A' }}>
            <LinearGradient colors={['#312E81', '#6D28D9', '#BE185D']} start={{x:0,y:0}} end={{x:1,y:1}} style={{ padding: 22, alignItems: 'center' }}>
              <Text style={{ fontSize: 44, marginBottom: 8 }}>🚌🌍</Text>
              <Text style={{ color: '#F9A8D4', fontSize: 11, fontWeight: '800', letterSpacing: 2 }}>{t('game.kickoff.subtitle')}</Text>
              <Text style={{ color: '#FFFFFF', fontSize: 30, fontWeight: '900', textAlign: 'center', marginTop: 6 }}>{t('game.kickoff.title')}</Text>
            </LinearGradient>
            <View style={{ padding: 18, gap: 10 }}>
              <Text style={{ color: '#E2E8F0', fontSize: 14, lineHeight: 20 }}>📍 {t('game.kickoff.start')}</Text>
              <Text style={{ color: '#E2E8F0', fontSize: 14, lineHeight: 20 }}>🎯 {t('game.kickoff.goal')}</Text>
              <Text style={{ color: '#E2E8F0', fontSize: 14, lineHeight: 20 }}>🎵 {t('game.kickoff.rule')}</Text>
              <Text style={{ color: '#CBD5E1', fontSize: 13, lineHeight: 19 }}>🔥 {t('game.kickoff.hype')}</Text>
              <TouchableOpacity onPress={dismissKickoff} activeOpacity={0.9} style={{ marginTop: 8, borderRadius: 14, overflow: 'hidden' }}>
                <LinearGradient colors={['#FDE68A', '#F59E0B']} start={{x:0,y:0}} end={{x:1,y:1}} style={{ paddingVertical: 14, alignItems: 'center' }}>
                  <Text style={{ color: '#1F2937', fontSize: 16, fontWeight: '900' }}>{t('game.kickoff.cta')}</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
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
