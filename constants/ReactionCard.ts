import { Dimensions } from 'react-native';
import { theme } from './theme';

export type ReactionCardType =
  | 'MUTE'
  | 'DUEL'
  | 'STOP_BLAST'
  | 'FEATURING'
  | 'ALLIANCE'
  | 'COPYRIGHTS'
  | 'CHARITY_SHOW'
  | 'ROYALTIES'
  | 'ARTIST_HOLD'
  | 'SOLD_OUT'
  | 'BAD_REVIEW'
  | 'MANAGEMENT_FEE'
  | 'RECORD_DEAL';

export interface ReactionCardDef {
  type: ReactionCardType;
  emoji: string;
  label: string;
  description: string;
  color: string;
}

export interface ReactionCardPickerModalProps {
  visible: boolean;
  targetPlayer: { id: string; name: string; score: number } | null;
  /** Cards to disable (already active or not applicable) */
  disabledCards?: Partial<Record<ReactionCardType, string>>; // type → reason
  /** Cards not offered at all */
  hiddenCards?: ReactionCardType[];
  /** Nombre del líder actual, para explicar efectos como ROYALTIES o ARTIST HOLD. */
  leaderName?: string;
  onSelect: (cardType: ReactionCardType, playerId: string) => void;
  onClose: () => void;
}

/** Cartas que necesitan elegir a otro jugador (mínimo 3 en la partida). */
export const PARTNER_REQUIRED_CARDS: ReactionCardType[] = ['FEATURING', 'DUEL', 'ALLIANCE', 'RECORD_DEAL'];

export const REACTION_CARDS: ReactionCardDef[] = [
  {
    type: 'MUTE',
    emoji: '❄️',
    label: 'MUTE',
    description: 'Congela al objetivo y le salta el próximo turno',
    color: theme.lamp,
  },

  {
    type: 'DUEL',
    emoji: '⚔️',
    label: 'DUEL',
    description: 'Head-to-head, 1 vs 1',
    color: theme.lamp,
  },
  {
    type: 'STOP_BLAST',
    emoji: '🛑',
    label: 'STOP BLAST',
    description: 'Solo el portador puede responder en la próxima ronda',
    color: theme.lamp,
  },
  {
    type: 'FEATURING',
    emoji: '🎤',
    label: 'FEATURING',
    description: 'Si el objetivo gana, el portador recibe los mismos puntos',
    color: theme.lamp,
  },
  {
    type: 'RECORD_DEAL',
    emoji: '✍️',
    label: 'RECORD DEAL',
    description: 'Firma a un jugador: durante 2 rondas ganas sus mismos puntos cuando acierte',
    color: theme.lamp,
  },
  {
    type: 'ALLIANCE',
    emoji: '🤝',
    label: 'ALLIANCE',
    description: 'Si cualquiera acierta, ambos ganan 1 pt en la próxima ronda',
    color: theme.lamp,
  },
  {
    type: 'ROYALTIES',
    emoji: '💰',
    label: 'ROYALTIES',
    description: 'Roba 1 punto al líder',
    color: theme.lamp,
  },
  {
    type: 'COPYRIGHTS',
    emoji: '©️',
    label: 'COPYRIGHTS',
    description: 'Roba los puntos de la última ronda a quien los ganó',
    color: theme.lamp,
  },
  {
    type: 'ARTIST_HOLD',
    emoji: '🔒',
    label: 'ARTIST HOLD',
    description: 'Bloquea al líder 2 rondas',
    color: theme.lamp,
  },
  {
    type: 'CHARITY_SHOW',
    emoji: '🎸',
    label: 'CHARITY SHOW',
    description: 'El líder le regala 1 pt al último',
    color: theme.lamp,
  },
  {
    type: 'SOLD_OUT',
    emoji: '🎟️',
    label: 'SOLD OUT',
    description: '+1 punto extra para ti',
    color: theme.lamp,
  },
  {
    type: 'BAD_REVIEW',
    emoji: '💔',
    label: 'BAD REVIEW',
    description: 'Quien obtiene la carta pierde 1 punto',
    color: theme.lamp,
  },
  {
    type: 'MANAGEMENT_FEE',
    emoji: '💼',
    label: 'MANAGEMENT FEE',
    description: 'El manager del portador cobra su comisión: pierde 1 punto',
    color: theme.lamp,
  },
];

export const { width } = Dimensions.get('window');

export const CARD_WIDTH = (width - 48 - 10) / 2; // 16px padding × 2 + 10px gap
