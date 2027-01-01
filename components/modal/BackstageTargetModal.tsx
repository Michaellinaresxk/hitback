import React from 'react';
import { useTranslation } from 'react-i18next';
import type { Player } from '@/store/types/gameStoreTypes';
import type { ReactionCardType } from '@/constants/ReactionCard';
import PlayerPickModal from './PlayerPickModal';

interface Props {
  visible: boolean;
  cardType: ReactionCardType;
  sourcePlayerId: string;
  players: Player[];
  onSelectTarget: (targetPlayerId: string) => void;
  onClose: () => void;
}

export default function BackstageTargetModal({
  visible,
  cardType,
  sourcePlayerId,
  players,
  onSelectTarget,
  onClose,
}: Props) {
  const { t } = useTranslation();
  return (
    <PlayerPickModal
      visible={visible}
      cardType={cardType}
      prompt={t('backstage.selectTarget')}
      holderId={sourcePlayerId}
      holderName={players.find((player) => player.id === sourcePlayerId)?.name}
      players={players}
      onSelect={onSelectTarget}
      onClose={onClose}
    />
  );
}
