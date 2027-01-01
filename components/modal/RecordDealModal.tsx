import React from 'react';
import { useTranslation } from 'react-i18next';
import PlayerPickModal from './PlayerPickModal';

interface RecordDealModalProps {
  visible: boolean;
  ownerName: string;
  ownerId: string;
  players: { id: string; name: string }[];
  /** IDs ya comprometidos en un record deal activo — no pueden ser elegidos */
  committedPlayerIds?: string[];
  onSelectTarget: (targetId: string) => void;
  onClose: () => void;
}

export default function RecordDealModal({
  visible,
  ownerName,
  ownerId,
  players,
  committedPlayerIds,
  onSelectTarget,
  onClose,
}: RecordDealModalProps) {
  const { t } = useTranslation();
  return (
    <PlayerPickModal
      visible={visible}
      cardType='RECORD_DEAL'
      prompt={`${ownerName} ${t('recordDealModal.choosePlayer')}`}
      holderId={ownerId}
      holderName={ownerName}
      players={players}
      busyPlayerIds={committedPlayerIds}
      busyLabel={t('recordDealModal.committed')}
      onSelect={onSelectTarget}
      onClose={onClose}
    />
  );
}
