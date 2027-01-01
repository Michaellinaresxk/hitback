import { CurrentCard } from '@/types/game.types';
import { BoardTile } from '@/types/worldTour.types';
import type { BackstageCard, PlayMode } from '@/types/backstage.types';
import type { GameSession, GameAward, PendingCityDecision } from '@/services/GameSessionService';

export interface Player {
  id: string;
  name: string;
  score: number;
  correctAnswers: number;
  isCurrentTurn: boolean;
  availableTokens: number[];
  powerCards: any[];
  currentBet: number;
  isImmune: boolean;
  boostActive: boolean;
  peekUsed: boolean;
  consecutiveWins: number;
  cardTypeStreaks: Record<string, number>;
  difficultyStreaks: Record<string, number>;
  isFrozen: boolean; // ❄️ true = su próximo turno será saltado
  boardPosition: number; // 🗺️ World Tour: 0-21
  hype: number; // 0-3
  hypeRoundsLeft: number | null;
  frozenForRound: number | null;
  artistHoldRoundsLeft: number;
  lossStreak: number;
  bSideActive: boolean;
}

export type Card = CurrentCard;

// ─────────────────────────────────────────────────────────────────────────────
// GAME STATE
// ─────────────────────────────────────────────────────────────────────────────

export interface GameState {
  id: string;
  players: Player[];
  worldTourRoutes: Record<string, BoardTile[]> | null;
  playMode: PlayMode | null;
  backstageInterval: number | null;
  pendingBackstageCard: BackstageCard | null;
  pendingCityDecision: PendingCityDecision | null;
  hypeRewards: number[] | null;
  currentTurn: number;
  gameMode: 'normal' | 'battle' | 'speed' | 'viral';
  timeLeft: number;
  gameDurationMinutes: number;
  isActive: boolean;
  round: number;
  currentCard: Card | null;
  isScanning: boolean;
  error: string | null;
  timerInterval: ReturnType<typeof setInterval> | null;
  gamePot: { tokens: number; powerCards: any[] };
  viralMomentActive: boolean;
  speedRoundCards: Card[];
  speedRoundAnswers: Record<string, number>;
  battleRound: any;
  currentSpeedRoundIndex: number;
  speedRoundTimeLeft: number;
  audioFinished: boolean;
  showQuestion: boolean;
  showAnswer: boolean;
  showGameEndModal: boolean;
  awards: GameAward[];
  battleModeActive: boolean;
  speedRoundActive: boolean;
  selectedBattlePlayers: { player1Id: string; player2Id: string } | null;
  featuringPlayerId: string | null;
  featuringTargetId: string | null;
  backendConnected: boolean;
  lastBackendCheck: string | null;
  doublePlatinumActive: boolean;
  stopBlastActive: boolean;
  stopBlastHolderId: string | null;
  duelActive: boolean;
  duelPlayer1Id: string | null;
  duelPlayer2Id: string | null;
}

// ─────────────────────────────────────────────────────────────────────────────
// GAME STORE
// ─────────────────────────────────────────────────────────────────────────────

export interface GameStore extends GameState {
  // ── Player slice ───────────────────────────────────────────────────────────
  addPlayer: (name: string) => void;
  removePlayer: (id: string) => void;
  toggleFreezePlayer: (playerId: string) => void;
  advancePlayerBoard: (playerId: string) => BoardTile | null;
  applyRoyalties: (holderId: string) => void;
  updateLossStreaks: (winnerId: string | null) => string[];
  applyBSideBonus: (winnerId: string) => boolean;
  applyArtistHold: () => void;
  applyCopyrights: (playerId: string, points: number) => void;
  applySoldOut: (holderId: string) => void;
  applyBadReview: (targetId: string) => void;
  applyManagementFee: (targetId: string) => void;
  applyCharityShow: () => {
    leaderId: string;
    leaderName: string;
    recipientId: string;
    recipientName: string;
    tiedCount: number;
  } | null;

  placeBet: (playerId: string, tokenValue: number) => void;
  clearBets: () => void;
  addPowerCard: (playerId: string, powerCard: any) => void;
  usePowerCard: (
    playerId: string,
    powerCardId: string,
    targetPlayerId?: string,
  ) => void;
  activateBoost: (playerId: string) => void;
  deactivateBoost: (playerId: string) => void;
  awardPoints: (playerId: string, points?: number, answerTime?: number) => void;

  /**
   * Alliance (ReactionCardRules): si cualquiera de los dos responde bien,
   * ambos ganan 1 pt. El ganador conserva sus puntos de la respuesta y el
   * compañero recibe +1. Funciona en ambas direcciones.
   */
  awardAllianceBonus: (winnerId: string, pointsAwarded: number) => void;

  /**
   * Featuring 100/100
   * Llama después de awardAllianceBonus.
   * Si gana el jugador elegido, el portador recibe los mismos puntos (no al revés).
   * El featuring se consume al cobrar (uso único) — clearFeaturing() se llama desde game.tsx.
   */
  applyFeaturingBonus: (partnerId: string, pointsAwarded: number) => void;

  syncPlayersFromBackend: (
    backendPlayers: {
      id: string;
      name: string;
      score: number;
      boardPosition?: number;
      hype?: number;
      hypeRoundsLeft?: number | null;
      availableTokens: number[];
      stats?: {
        correctAnswers?: number;
      };
      effects?: {
        isFrozen?: boolean;
        frozenRoundsLeft?: number;
        frozenForRound?: number | null;
        lossStreak?: number;
        bSideActive?: boolean;
      };
    }[],
  ) => void;

  // ── Game slice ────────────────────────────────────────────────────────────
  createNewGame: () => void;
  startGame: (
    routesOrOptions?:
      | Record<string, BoardTile[]>
      | {
          routes?: Record<string, BoardTile[]>;
          playMode?: PlayMode;
          backstageInterval?: number;
        },
  ) => Promise<void>;
  restoreGame: (session: GameSession) => Promise<void>;
  setGameActive: (active: boolean) => void;
  endGame: () => Promise<void>;
  finalizeGame: (reason?: 'time' | 'score' | 'manual') => Promise<void>;
  nextTurn: () => void;
  /** Sincroniza efectos de ronda canónicos (STOP-BLAST, DUEL, FEATURING, freeze). */
  hydrateActiveEffects: (
    activeEffects?: {
      type: string;
      status?: string;
      sourcePlayerId?: string;
      targetPlayerIds?: string[];
    }[],
    backendPlayers?: Parameters<GameStore['syncPlayersFromBackend']>[0],
  ) => void;
  setPendingBackstageCard: (card: BackstageCard | null) => void;
  setPendingCityDecision: (decision: PendingCityDecision | null) => void;
  setGameDuration: (minutes: number) => void;
  startTimer: (duration: number) => void;
  stopTimer: () => void;
  startBattleMode: (player1Id: string, player2Id: string) => void;
  startSpeedRound: () => void;
  startViralMoment: () => void;
  activateFeaturing: (portadorId: string, targetId: string) => void;
  clearFeaturing: () => void;
  activateDoublePlatinum: () => void;
  clearDoublePlatinum: () => void;
  clearStopBlast: () => void;
  clearDuel: () => void;
  activateStopBlast: (holderId: string) => void;
  activateDuel: (player1Id: string, player2Id: string) => void;

  // ── Card slice ────────────────────────────────────────────────────────────
  scanCard: (qrCode: string, gameCard?: Card) => Promise<void>;

  // ── UI slice ──────────────────────────────────────────────────────────────
  setAudioFinished: (finished: boolean) => void;
  setShowQuestion: (show: boolean) => void;
  setShowAnswer: (show: boolean) => void;
  setShowGameEndModal: (show: boolean) => void;
  setScanning: (scanning: boolean) => void;
  setError: (error: string | null) => void;

  // ── Backend slice ─────────────────────────────────────────────────────────
  checkBackendConnection: () => Promise<boolean>;
  syncWithBackend: () => Promise<void>;

  // ── Alliance slice ────────────────────────────────────────────────────────
  alliances: Alliance[];
  declareAlliance: (player1Id: string, player2Id: string) => void;
  dissolveAlliance: (allianceId: string) => void;
  decrementAllianceRounds: () => void;
  getPlayerAlliance: (playerId: string) => Alliance | null;
}

// ─────────────────────────────────────────────────────────────────────────────
// ALLIANCE
// ─────────────────────────────────────────────────────────────────────────────

export interface Alliance {
  id: string;
  player1Id: string;
  player2Id: string;
  roundsLeft: number;
  createdAtRound: number;
}
