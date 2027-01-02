import * as SecureStore from 'expo-secure-store';
import { getApiBaseUrl } from '@/constants/Api';
import type { PowerCard } from '@/types/game.types';
import type { BoardTile } from '@/types/worldTour.types';
import type { BackstageCard, PlayMode } from '@/types/backstage.types';

// ✅ Conecta con el nuevo API v2 (SIN QR)
// ✅ Maneja sesiones de juego completas
// ✅ Control 100% desde la app

// 🔧 CONFIGURACIÓN
const getBaseUrl = (): string => getApiBaseUrl();

// 📋 TIPOS
export interface SessionConfig {
  players: string[];
  genres: string[];
  decades: string[];
  difficulty: 'EASY' | 'MEDIUM' | 'HARD' | 'EXPERT' | 'ANY';
  targetScore: number;
  timeLimit: number;
  tokensPerPlayer: number;
  powerCardsPerPlayer: number;
  playMode: PlayMode;
  backstageInterval?: number;
  hypeEnabled?: boolean;
  hypeRewards?: number[];
  worldTourRoutes: Record<string, BoardTile[]>;
}

export interface SessionPlayerEffects {
  isFrozen?: boolean;
  frozenRoundsLeft?: number;
  frozenForRound?: number | null;
  lossStreak?: number;
  bSideActive?: boolean;
  stopBlastActive?: boolean;
  duelActive?: boolean;
  duelOpponentId?: string | null;
  featuringPartnerId?: string | null;
}

export interface SessionPlayer {
  id: string;
  name: string;
  score: number;
  boardPosition: number;
  hype?: number;
  hypeRoundsLeft?: number | null;
  availableTokens: number[];
  tokens?: number;
  powerCards: PowerCard[];
  stats: {
    correctAnswers: number;
    wrongAnswers: number;
    tokensWon: number;
    tokensLost: number;
  };
  effects?: SessionPlayerEffects;
}

export interface SessionAlliance {
  id: string;
  player1Id: string;
  player2Id: string;
  roundsLeft: number;
  createdAtRound: number;
  status?: 'active' | 'expired';
}

export interface SessionActiveEffect {
  id: string;
  type: string;
  sourceCard?: string;
  sourcePlayerId: string;
  targetPlayerIds: string[];
  roundsLeft: number;
  createdAtRound: number;
  status: 'active' | 'consumed' | 'expired';
}

export interface GameAward {
  playerId: string;
  awardId: string;
}

export interface PendingCityDecision {
  playerId: string;
  position: number;
}

export interface CityDecisionResult {
  playerId: string;
  position?: number;
  choice: 'teaser' | 'release';
  fansAwarded: number;
  hype: number;
  hypeRoundsLeft?: number | null;
}

export interface GameSession {
  id: string;
  status: 'created' | 'playing' | 'paused' | 'finished';
  createdAt: string;
  config: SessionConfig;
  players: SessionPlayer[];
  worldTourRoutes: Record<string, BoardTile[]> | null;
  currentPlayerIndex: number;
  round: number;
  usedTrackIds: string[];
  currentRound: CurrentRound | null;
  timeRemaining: number;
  startedAt: string | null;
  alliances?: SessionAlliance[];
  activeEffects?: SessionActiveEffect[];
  backstageCard?: BackstageCard | null;
  pendingCityDecision?: PendingCityDecision | null;
  doublePlatinumActive?: boolean;
  powerCardState?: any;
  awards?: GameAward[];
  timer?: {
    durationMs: number;
    remainingMs: number;
    startedAt: string | null;
    pausedAt: string | null;
    isPaused: boolean;
  };
}

export interface ScoreModifiers {
  alliancePartnerId?: string;
  featuringPartnerId?: string;
  bSidePlayerId?: string;
}

export interface ScoreAdjustment {
  playerId: string;
  delta: number;
  reason: string;
}

export interface CurrentRound {
  number: number;
  track: {
    id: string;
    genre: string;
    decade: string;
    audioUrl: string | null;
    audioSource: string;
  };
  question: {
    type: 'song' | 'artist' | 'decade' | 'year' | 'lyrics' | 'challenge';
    text: string;
    icon: string;
    points: number;
    hints: string[];
    isChallenge: boolean;
  };
  gameMasterAnswer?: {
    correct: string;
    trackTitle: string;
    trackArtist: string;
    acceptableAnswers?: string[];
  };
}

export interface RoundResult {
  correctAnswer: string;
  trackInfo: {
    title: string;
    artist: string;
  };
  winner: {
    id: string;
    name: string;
    newScore: number;
  } | null;
  pointsAwarded: number;
  tokenBonus?: number;
  basePoints?: number;
  backstage?: BackstageCard | null;
  cityDecision?: PendingCityDecision | null;
  hypeCooled?: string[];
  bSideActivatedPlayerIds?: string[];
  isCandidate?: boolean;
  candidatePlayerId?: string;
  candidatePlayerName?: string;
  powerCardEffect?: {
    cardId: string;
    cardName: string;
    emoji: string;
    multiplier: number;
    basePointsBeforeCard: number;
    finalPointsAfterCard: number;
  };
  comboStatus?: {
    type: string;
    message: string;
    cardAwarded?: {
      id: string;
      type: string;
      name: string;
      description: string;
      emoji: string;
      usageLimit: number;
      effectOnDraw: { scoreChange?: number } | null;
      qrCode?: string;
    };
  };
  tokensLost?: Record<string, number>;
  tokensWon?: number;
  scoreModifiers?: {
    type: 'ALLIANCE' | 'FEATURING' | 'B_SIDE' | 'RECORD_DEAL';
    playerId: string;
    points: number;
    sourcePlayerId?: string;
    signedPlayerId?: string;
  }[];
  players?: SessionPlayer[];
  gameOver?: boolean;
  gameWinner?: {
    id: string;
    name: string;
    score: number;
  };
}

export interface BetInfo {
  tokens: number;
  multiplier: number;
}

// 🏭 CLASE PRINCIPAL
class GameSessionService {
  private baseUrl: string;
  private timeout: number = 15000;
  private currentSessionId: string | null = null;
  private currentSessionToken: string | null = null;
  private readonly credentialsStorageKey = 'hitback.session-credentials';

  constructor() {
    this.baseUrl = getBaseUrl();
    console.log(`🎮 GameSessionService initialized`);
    console.log(`   Base URL: ${this.baseUrl}/api/v2/game`);
  }

  // ════════════════════════════════════════════════════════════
  // 🔧 CONFIGURACIÓN
  // ════════════════════════════════════════════════════════════

  setBaseUrl(url: string): void {
    this.baseUrl = url.replace(/\/$/, '');
    console.log(`🔧 GameSessionService URL: ${this.baseUrl}`);
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }

  getCurrentSessionId(): string | null {
    return this.currentSessionId;
  }

  getCurrentSessionToken(): string | null {
    return this.currentSessionToken;
  }

  private pendingRoomCode: string | null = null;
  private pendingGmToken: string | null = null;
  setPendingRoomCode(code: string | null) { this.pendingRoomCode = code?.trim() || null; }
  getPendingRoomCode(): string | null { return this.pendingRoomCode; }
  setPendingGmToken(token: string | null) { this.pendingGmToken = token?.trim() || null; }
  getPendingGmToken(): string | null { return this.pendingGmToken; }

  // ════════════════════════════════════════════════════════════
  // 🌐 FETCH HELPER
  // ════════════════════════════════════════════════════════════

  private async fetchAPI<T>(
    endpoint: string,
    options: RequestInit = {},
  ): Promise<T> {
    const url = `${this.baseUrl}/api/v2/game${endpoint}`;

    console.log(`🌐 API Call: ${options.method || 'GET'} ${endpoint}`);

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeout);
      try {
        const response = await fetch(url, {
          ...options,
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...(this.currentSessionToken
              ? { Authorization: `Bearer ${this.currentSessionToken}` }
              : {}),
            ...options.headers,
          },
        });

        const data = await response.json().catch(() => null);

        if (!response.ok || !data?.success) {
          const errorMessage =
            typeof data?.error === 'string'
              ? data.error
              : data?.error?.message || data?.message || `HTTP ${response.status}`;
          throw new Error(errorMessage || 'Error del servidor');
        }

        return data;
      } finally {
        clearTimeout(timeoutId);
      }
    } catch (error) {
      if ((error as Error).name === 'AbortError') {
        throw new Error('Timeout: El servidor no respondió');
      }
      throw error;
    }
  }

  // ════════════════════════════════════════════════════════════
  // 📋 CREAR SESIÓN
  // ════════════════════════════════════════════════════════════

  /**
   * Crea una nueva sesión de juego
   */
  async createSession(config: Partial<SessionConfig>): Promise<{
    success: boolean;
    session: GameSession;
    capabilityToken: string;
  }> {
    console.log(`📋 Creating session...`, config);
    this.currentSessionId = null;
    this.currentSessionToken = null;

    const result = await this.fetchAPI<{
      success: boolean;
      session: GameSession;
      capabilityToken: string;
    }>('/session', {
      method: 'POST',
      body: JSON.stringify(config),
    });

    if (result.success && result.session) {
      this.currentSessionId = result.session.id;
      this.currentSessionToken = result.capabilityToken;
      try {
        await SecureStore.setItemAsync(
          this.credentialsStorageKey,
          JSON.stringify({
            sessionId: this.currentSessionId,
            capabilityToken: this.currentSessionToken,
          }),
        );
      } catch (error) {
        console.error('Could not securely store the session credentials:', error);
        await this.deleteSession(this.currentSessionId).catch((cleanupError) => {
          console.error(
            'Could not clean up session after secure storage failure:',
            cleanupError,
          );
        });
        throw new Error('No se pudo guardar de forma segura la sesión');
      }
      console.log(`✅ Session created: ${this.currentSessionId}`);
    }

    return result;
  }

  // ════════════════════════════════════════════════════════════
  // ▶️ INICIAR JUEGO
  // ════════════════════════════════════════════════════════════

  /**
   * Inicia la partida
   */
  async startGame(sessionId?: string): Promise<{
    success: boolean;
    session: GameSession;
    error?: string;
  }> {
    const id = sessionId || this.currentSessionId;

    if (!id) {
      throw new Error('No hay sesión activa');
    }

    console.log(`▶️ Starting game: ${id}`);

    return this.fetchAPI(`/session/${id}/start`, {
      method: 'POST',
    });
  }

  // ════════════════════════════════════════════════════════════
  // 🎵 SIGUIENTE RONDA
  // ════════════════════════════════════════════════════════════

  /**
   * Obtiene la siguiente ronda (track + pregunta aleatorios)
   * ✅ Este es el reemplazo del QR scan
   */
  async nextRound(
    sessionId?: string,
    forceQuestionType?: string,
  ): Promise<{
    success: boolean;
    round?: CurrentRound;
    gameOver?: boolean;
    winner?: { id: string; name: string; score: number };
    error?: string;
    session?: GameSession;
    activeEffects?: {
      type: string;
      status?: string;
      sourcePlayerId?: string;
      targetPlayerIds?: string[];
    }[];
    players?: SessionPlayer[];
  }> {
    const id = sessionId || this.currentSessionId;

    if (!id) {
      throw new Error('No hay sesión activa');
    }

    console.log(`🎵 Getting next round for session: ${id}`);

    const body: { forceQuestionType?: string } = {};
    if (forceQuestionType) {
      body.forceQuestionType = forceQuestionType;
    }

    return this.fetchAPI(`/session/${id}/round`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  // ════════════════════════════════════════════════════════════
  // 🎰 REGISTRAR APUESTAS
  // ════════════════════════════════════════════════════════════

  /**
   * Registra la apuesta de un jugador
   */
  async placeBet(
    playerId: string,
    tokens: number,
    sessionId?: string,
  ): Promise<{
    success: boolean;
    bet: BetInfo;
    playerTokens: number;
    error?: string;
  }> {
    const id = sessionId || this.currentSessionId;

    if (!id) {
      throw new Error('No hay sesión activa');
    }

    console.log(`🎰 Placing bet: player=${playerId}, tokens=${tokens}`);

    return this.fetchAPI(`/session/${id}/bet`, {
      method: 'POST',
      body: JSON.stringify({ playerId, tokens }),
    });
  }

  // ════════════════════════════════════════════════════════════
  // ✅ REVELAR RESPUESTA
  // ════════════════════════════════════════════════════════════

  /**
   * Revela la respuesta y asigna puntos al ganador
   */
  async revealAnswer(
    winnerId: string | null,
    scoreModifiers: ScoreModifiers = {},
    sessionId?: string,
  ): Promise<{
    success: boolean;
    results: RoundResult;
    players: SessionPlayer[];
    error?: string;
  }> {
    const id = sessionId || this.currentSessionId;

    if (!id) {
      throw new Error('No hay sesión activa');
    }

    console.log(`✅ Revealing answer, winner: ${winnerId || 'none'}`);

    return this.fetchAPI(`/session/${id}/reveal`, {
      method: 'POST',
      body: JSON.stringify({ winnerId, scoreModifiers }),
    });
  }

  // ════════════════════════════════════════════════════════════
  // 📊 ESTADO DE SESIÓN
  // ════════════════════════════════════════════════════════════

  /**
   * Obtiene el estado actual de la sesión
   */
  async getStatus(sessionId?: string): Promise<{
    success: boolean;
    session: GameSession;
  }> {
    const id = sessionId || this.currentSessionId;

    if (!id) {
      throw new Error('No hay sesión activa');
    }

    return this.fetchAPI(`/session/${id}`, {
      method: 'GET',
    });
  }

  async restoreCurrentSession(): Promise<{
    success: boolean;
    session?: GameSession;
    error?: string;
  }> {
    const storedCredentials = await SecureStore.getItemAsync(
      this.credentialsStorageKey,
    );
    if (!storedCredentials) return { success: false };

    let credentials: { sessionId?: string; capabilityToken?: string };
    try {
      credentials = JSON.parse(storedCredentials);
    } catch (error) {
      console.error('Stored game session credentials are invalid:', error);
      await SecureStore.deleteItemAsync(this.credentialsStorageKey);
      return { success: false };
    }

    if (!credentials.sessionId || !credentials.capabilityToken) {
      await SecureStore.deleteItemAsync(this.credentialsStorageKey);
      return { success: false };
    }

    this.currentSessionId = credentials.sessionId;
    this.currentSessionToken = credentials.capabilityToken;
    try {
      const result = await this.getStatus();
      if (!result.success || !result.session) {
        throw new Error('El servidor no devolvió el estado de la sesión');
      }
      return result;
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error ? error.message : 'No se pudo recuperar el tour',
      };
    }
  }

  /**
   * Lista todas las sesiones activas
   */
  async getAllSessions(): Promise<{
    success: boolean;
    count: number;
    sessions: {
      id: string;
      status: string;
      players: number;
      round: number;
      createdAt: string;
    }[];
  }> {
    return this.fetchAPI('/sessions', {
      method: 'GET',
    });
  }

  // ════════════════════════════════════════════════════════════
  // ⚡ CARTAS DE PODER
  // ════════════════════════════════════════════════════════════

  /**
   * Escanea el QR de una power card física y la añade al inventario del jugador
   */
  async scanPowerCard(
    qrCode: string,
    playerId: string,
    sessionId?: string,
  ): Promise<{
    success: boolean;
    data: {
      playerId: string;
      cardId: string;
      cardName: string;
      cardType: string;
      emoji: string;
      description: string;
      usageLimit: number;
      effectOnDraw: { scoreChange: number } | null;
      scannedAt: string;
    };
    message: string;
  }> {
    const id = sessionId || this.currentSessionId;

    console.log(`🔍 Scanning power card QR: ${qrCode} for player ${playerId}`);

    try {
      // Note: Power card endpoint is at /api/cards/scan-qr (not /api/v2/game)
      const url = `${this.baseUrl}/api/cards/scan-qr`;

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(this.currentSessionToken
            ? { Authorization: `Bearer ${this.currentSessionToken}` }
            : {}),
        },
        body: JSON.stringify({ qrCode, playerId, sessionId: id }),
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Error al escanear power card');
      }

      console.log(`✅ Power card scanned: ${data.data.cardName}`);

      return data;
    } catch (error) {
      console.error('❌ Error scanning power card:', error);
      throw error;
    }
  }

  /**
   * Usa una carta de poder
   */
  async usePowerCard(
    playerId: string,
    cardId: string,
    targetPlayerId?: string,
    sessionId?: string,
  ): Promise<{
    success: boolean;
    message: string;
  }> {
    const id = sessionId || this.currentSessionId;

    if (!id) {
      throw new Error('No hay sesión activa');
    }

    console.log(`⚡ Using power card: ${cardId} by ${playerId}`);

    return this.fetchAPI(`/session/${id}/power`, {
      method: 'POST',
      body: JSON.stringify({ playerId, cardId, targetPlayerId }),
    });
  }

  async activateDoublePlatinum(sessionId?: string): Promise<{ success: boolean }> {
    const id = sessionId || this.currentSessionId;
    if (!id) throw new Error('No hay sesión activa');
    return this.fetchAPI(`/session/${id}/double-platinum`, { method: 'POST' });
  }

  /**
   * Aplica un delta de puntos a un jugador en el backend.
   * Llamado por Reaction Cards para mantener el backend sincronizado.
   * El frontend ya aplicó la mutación local — esto asegura que el próximo
   * syncPlayersFromBackend no restaure el score anterior.
   *
   * @param backendPlayerId - ID del jugador en el backend (player_1, player_2…)
   * @param delta           - puntos a sumar (negativo para restar)
   * @param reason          - nombre de la Reaction Card para logging
   */
  async applyScoreDelta(
    backendPlayerId: string,
    delta: number,
    reason: string,
  ): Promise<{ success: boolean; players: SessionPlayer[] }> {
    return this.applyScoreSettlement([
      { playerId: backendPlayerId, delta, reason },
    ]);
  }

  async applyScoreSettlement(
    adjustments: ScoreAdjustment[],
  ): Promise<{ success: boolean; players: SessionPlayer[] }> {
    const id = this.currentSessionId;
    if (!id) {
      throw new Error('No hay sesión activa para liquidar puntuación');
    }

    console.log(
      `🎴 Applying ${adjustments.length} canonical score adjustment(s)`,
    );

    try {
      return await this.fetchAPI(
        `/session/${id}/score-settlement`,
        {
          method: 'POST',
          body: JSON.stringify({ adjustments }),
        },
      );
    } catch (error) {
      console.error('❌ Score settlement failed:', error);
      throw error;
    }
  }

  async applyReactionCard(command: {
    sourcePlayerId: string;
    cardType: string;
    targetPlayerId?: string | null;
    payload?: Record<string, any>;
    idempotencyKey?: string;
  }): Promise<{
    success: boolean;
    event?: any;
    session?: GameSession;
    players?: SessionPlayer[];
    activeEffects?: any[];
    alliances?: any[];
    error?: string;
  }> {
    const id = this.currentSessionId;
    if (!id) throw new Error('No hay sesión activa');
    return this.fetchAPI(`/session/${id}/reaction-cards/apply`, {
      method: 'POST',
      body: JSON.stringify(command),
    });
  }

  async submitCityDecision(command: {
    playerId: string;
    position: number;
    choice: 'teaser' | 'release' | 'skip';
  }): Promise<{
    success: boolean;
    result?: CityDecisionResult;
    players?: SessionPlayer[];
    gameOver?: boolean;
    gameWinner?: { id: string; name: string; score: number } | null;
    session?: GameSession;
    error?: string;
  }> {
    const id = this.currentSessionId;
    if (!id) throw new Error('No hay sesión activa');
    return this.fetchAPI(`/session/${id}/city-decision`, {
      method: 'POST',
      body: JSON.stringify(command),
    });
  }

  async dissolveAlliance(allianceId: string): Promise<any> {
    const id = this.currentSessionId;
    if (!id) throw new Error('No hay sesión activa');
    return this.fetchAPI(`/session/${id}/alliances/${allianceId}/dissolve`, {
      method: 'POST',
    });
  }

  async finalizeSession(
    reason: 'time' | 'score' | 'manual' = 'manual',
  ): Promise<{
    success: boolean;
    session?: GameSession;
    gameOver?: boolean;
    gameWinner?: any;
    alreadyFinished?: boolean;
    error?: string;
  }> {
    const id = this.currentSessionId;
    if (!id) throw new Error('No hay sesión activa');
    return this.fetchAPI(`/session/${id}/finalize`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  }

  // ════════════════════════════════════════════════════════════
  // 🗑️ ELIMINAR SESIÓN
  // ════════════════════════════════════════════════════════════

  /**
   * Elimina una sesión
   */
  async deleteSession(sessionId?: string): Promise<{
    success: boolean;
  }> {
    const id = sessionId || this.currentSessionId;

    if (!id) {
      throw new Error('No hay sesión activa');
    }

    console.log(`🗑️ Deleting session: ${id}`);

    const result = await this.fetchAPI<{ success: boolean }>(`/session/${id}`, {
      method: 'DELETE',
    });

    if (result.success && id === this.currentSessionId) {
      this.currentSessionId = null;
      this.currentSessionToken = null;
      await SecureStore.deleteItemAsync(this.credentialsStorageKey);
    }

    return result;
  }

  /** La sala pasó a otra partida: las credenciales de la anterior ya no sirven. */
  async switchSession(sessionId: string, capabilityToken: string): Promise<void> {
    this.currentSessionId = sessionId;
    this.currentSessionToken = capabilityToken;
    try {
      await SecureStore.setItemAsync(this.credentialsStorageKey, JSON.stringify({ sessionId, capabilityToken }));
    } catch (error) {
      // La partida ya está en marcha: solo se pierde poder recuperarla si se cierra la app.
      console.error('Could not securely store the session credentials:', error);
    }
  }

  /**
   * Limpiar sesión actual (sin eliminar en backend)
   */
  async clearCurrentSession(): Promise<void> {
    this.currentSessionId = null;
    this.currentSessionToken = null;
    await SecureStore.deleteItemAsync(this.credentialsStorageKey);
    console.log(`🧹 Current session cleared`);
  }

  // ════════════════════════════════════════════════════════════
  // 🧪 TEST DE CONEXIÓN
  // ════════════════════════════════════════════════════════════

  /**
   * Test de conexión al backend
   */
  async testConnection(): Promise<boolean> {
    console.log(`🧪 Testing connection to ${this.baseUrl}`);

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      const response = await fetch(`${this.baseUrl}/api/v2/game/health`, {
        method: 'GET',
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        console.log(`✅ Backend v2 connection OK`);
        console.log(`   Active sessions: ${data.activeSessions || 0}`);
        return true;
      }

      console.warn(`⚠️ Backend responded with ${response.status}`);
      return false;
    } catch (error) {
      console.error(`❌ Backend connection failed:`, error);
      return false;
    }
  }

  // ════════════════════════════════════════════════════════════
  // 📊 HELPERS
  // ════════════════════════════════════════════════════════════

  /**
   * Calcula multiplicador de apuesta
   */
  getBettingMultiplier(tokens: number): number {
    const multipliers: Record<number, number> = {
      0: 1,
      1: 1.5,
      2: 2,
      3: 2.5,
      4: 3,
      5: 4, // ALL IN
    };
    return multipliers[tokens] || 1;
  }

  /**
   * Obtiene emoji por tipo de pregunta
   */
  getQuestionTypeEmoji(type: string): string {
    const emojis: Record<string, string> = {
      song: '🎵',
      artist: '🎤',
      decade: '📅',
      year: '📆',
      lyrics: '📝',
      challenge: '🔥',
    };
    return emojis[type] || '🎵';
  }

  /**
   * Obtiene puntos base por tipo de pregunta
   */
  getQuestionTypePoints(type: string): number {
    const points: Record<string, number> = {
      song: 1,
      artist: 2,
      decade: 2,
      year: 3,
      lyrics: 3,
      challenge: 5,
    };
    return points[type] || 1;
  }
}

// 🏭 Exportar instancia singleton
export const gameSessionService = new GameSessionService();

// También exportar la clase para testing
export { GameSessionService };
