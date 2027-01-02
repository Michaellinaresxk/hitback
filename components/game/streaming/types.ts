import type { ReactionCardType } from '@/constants/ReactionCard';

/** Jugador tal y como llega en `publicState`. */
export interface StreamingPlayer {
  id: string;
  name: string;
  score: number;
  hype?: number;
  boardPosition?: number;
  connected?: boolean;
  isFrozen?: boolean;
  availableTokens?: number[];
}

export interface StreamingCard {
  playerId: string;
  cardType: ReactionCardType;
  position: number;
  /** A quién afectará, ya decidido por el servidor. */
  leaderId?: string | null;
  recipientId?: string | null;
  targetPlayerId?: string | null;
  tiedLeaders?: number;
  tiedRecipients?: number;
}

/** Respuesta ya resuelta. */
export interface StreamingAnswer {
  playerId: string;
  isCorrect: boolean;
  atMs: number;
  /** Desde que salió la pregunta. */
  elapsedMs?: number;
}
