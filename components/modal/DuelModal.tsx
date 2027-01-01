import React from 'react';
import { useTranslation } from 'react-i18next';
import PlayerPickModal from './PlayerPickModal';

interface DuelModalProps {
  visible: boolean;
  challengerName: string;
  challengerId: string;
  players: { id: string; name: string }[];
  onSelectOpponent: (opponentId: string) => void;
  onClose: () => void;
}

export default function DuelModal({
  visible,
  challengerName,
  challengerId,
  players,
  onSelectOpponent,
  onClose,
}: DuelModalProps) {
  const { t } = useTranslation();
  return (
    <PlayerPickModal
      visible={visible}
      cardType='DUEL'
      prompt={`${challengerName} ${t('duelModal.chooseOpponent')}`}
      holderId={challengerId}
      holderName={challengerName}
      players={players}
      onSelect={onSelectOpponent}
      onClose={onClose}
    />
  );
}
