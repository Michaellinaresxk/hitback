import React from 'react';
import { useTranslation } from 'react-i18next';
import PlayerPickModal from './PlayerPickModal';

interface FeaturingModalProps {
  visible: boolean;
  portadorName: string;
  portadorId: string;
  players: { id: string; name: string }[];
  /** IDs ya comprometidos en un featuring activo — no pueden ser elegidos */
  committedPlayerIds?: string[];
  onSelectPartner: (partnerId: string) => void;
  onClose: () => void;
}

export default function FeaturingModal({
  visible,
  portadorName,
  portadorId,
  players,
  committedPlayerIds,
  onSelectPartner,
  onClose,
}: FeaturingModalProps) {
  const { t } = useTranslation();
  return (
    <PlayerPickModal
      visible={visible}
      cardType='FEATURING'
      prompt={`${portadorName} ${t('featuringModal.choosePartner')}`}
      holderId={portadorId}
      holderName={portadorName}
      players={players}
      busyPlayerIds={committedPlayerIds}
      busyLabel={t('featuringModal.committed')}
      onSelect={onSelectPartner}
      onClose={onClose}
    />
  );
}
