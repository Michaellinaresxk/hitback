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
}

export interface StreamingReactionEvent {
  cardType: ReactionCardType;
  sourcePlayerId: string;
  targetPlayerId?: string | null;
  targetPlayerIds?: string[];
  leaderId?: string;
  recipientId?: string;
  deduction?: number;
  action?: string;
  noEffect?: boolean;
  reason?: string;
}
