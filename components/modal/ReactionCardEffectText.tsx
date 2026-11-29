import React from 'react';
import { Text } from 'react-native';
import type { StyleProp, TextStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { ReactionCardType } from '@/constants/ReactionCard';

/**
 * Texto del efecto real de una Reaction Card, con los nombres reales de los
 * jugadores. Todas las variantes viven en `backstage.effects.*` de los locales
 * (es / en / pl), nunca hardcodeadas en los componentes.
 */
export interface ReactionCardEffectNames {
  holder?: string;
  target?: string;
  leader?: string;
  recipient?: string;
  player?: string;
}

interface Props {
  cardType: ReactionCardType | 'B_SIDE';
  names?: ReactionCardEffectNames;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}

export default function ReactionCardEffectText({
  cardType,
  names = {},
  style,
  numberOfLines,
}: Props) {
  const { t } = useTranslation();

  const text = t(`backstage.effects.${cardType}`, {
    holder: names.holder ?? t('backstage.effectHolderFallback'),
    target: names.target ?? t('backstage.effectTargetFallback'),
    leader: names.leader ?? t('backstage.effectLeaderFallback'),
    recipient: names.recipient ?? t('backstage.effectRecipientFallback'),
    player: names.player ?? t('backstage.effectPlayerFallback'),
    defaultValue: t('backstage.noEffect.GENERIC'),
  });

  return (
    <Text style={style} numberOfLines={numberOfLines}>
      {text}
    </Text>
  );
}
