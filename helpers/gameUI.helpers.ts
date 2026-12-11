import type { Combo, Difficulty } from '@/types/game.types';

export const DIFFICULTY_VISUAL_CONFIG = {
  easy: { icon: 'star.fill', color: '#27AE60' },
  medium: { icon: 'sparkles', color: '#F39C12' },
  hard: { icon: 'flame.fill', color: '#E74C3C' },
  expert: { icon: 'crown.fill', color: '#9B59B6' },
} as const;

export const getComboDescription = (combo: Combo, t: (key: string) => string) => {
  switch (combo.reward.type) {
    case 'tokens':
      return `+${combo.reward.amount} ${t('rewards.token_unit_plural')}`;
    case 'points':
      return `+${combo.reward.amount} puntos`;
    case 'power_card':
      return t('rewards.extra_power_card');
    case 'multiplier':
      return `${combo.reward.amount}x ${t('rewards.next_round')}`;
    default:
      return '';
  }
};
