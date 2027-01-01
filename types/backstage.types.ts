import type { ReactionCardType } from '@/constants/ReactionCard';

/** How the tour is played. Distinct from the legacy `gameMode`. */
export type PlayMode = 'physical' | 'digital';

/** A Streaming backstage card pending application, as stored by the backend. */
export interface BackstageCard {
  playerId: string;
  cardType: ReactionCardType;
  position: number;
  cityId: string;
}

/** What a Reaction Card did, as settled by the backend. */
export interface ReactionEvent {
  cardType: ReactionCardType;
  sourcePlayerId: string;
  targetPlayerId?: string | null;
  leaderId?: string | null;
  recipientId?: string | null;
  /** How many were tied when the leader or the recipient was drawn. */
  tiedLeaders?: number;
  tiedRecipients?: number;
  deduction?: number;
  action?: string;
  noEffect?: boolean;
  reason?: string;
  /** Which of the three headlines goes on the cover. */
  story?: number;
}
