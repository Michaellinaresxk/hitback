import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import ReactionCardEffectText from './ReactionCardEffectText';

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
  committedPlayerIds = [],
  onSelectTarget,
  onClose,
}: RecordDealModalProps) {
  const { t } = useTranslation();
  const candidates = players.filter((p) => p.id !== ownerId);

  return (
    <Modal
      visible={visible}
      transparent
      animationType='fade'
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <Text style={styles.emoji}>✍️</Text>
          <Text style={styles.title}>RECORD DEAL</Text>
          <Text style={styles.subtitle}>
            <Text style={styles.ownerName}>{ownerName}</Text>{' '}
            {t('recordDealModal.choosePlayer', { defaultValue: 'elige a quién firmar:' })}
          </Text>

          <View style={styles.ruleBox}>
            <Text style={styles.ruleText}>
              {t('recordDealModal.rule', {
                defaultValue:
                  'Si el jugador firmado acierta durante las próximas 2 rondas, recibes los mismos puntos que él (100%).',
              })}
            </Text>
            <ReactionCardEffectText
              cardType='RECORD_DEAL'
              names={{ holder: ownerName }}
              style={styles.effectText}
            />
          </View>

          <FlatList
            data={candidates}
            keyExtractor={(item) => item.id}
            style={styles.list}
            renderItem={({ item }) => {
              const isCommitted = committedPlayerIds.includes(item.id);
              return (
                <TouchableOpacity
                  style={[
                    styles.playerButton,
                    isCommitted && styles.playerButtonDisabled,
                  ]}
                  onPress={() => !isCommitted && onSelectTarget(item.id)}
                  activeOpacity={isCommitted ? 1 : 0.8}
                  disabled={isCommitted}
                >
                  <Text
                    style={[
                      styles.playerButtonText,
                      isCommitted && styles.playerButtonTextDisabled,
                    ]}
                  >
                    ✍️ {item.name}
                  </Text>
                  {isCommitted && (
                    <Text style={styles.committedLabel}>
                      {t('recordDealModal.committed', { defaultValue: 'Ya firmado' })}
                    </Text>
                  )}
                </TouchableOpacity>
              );
            }}
          />

          <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
            <Text style={styles.cancelText}>
              {t('bettingModal.buttons.cancel')}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modal: {
    backgroundColor: '#1E293B',
    width: '88%',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
  },
  emoji: {
    fontSize: 48,
    marginBottom: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: '#FCD34D',
    letterSpacing: 2,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#94A3B8',
    textAlign: 'center',
    marginBottom: 16,
  },
  ownerName: {
    color: '#FCD34D',
    fontWeight: '700',
  },
  ruleBox: {
    backgroundColor: 'rgba(234,179,8,0.1)',
    borderColor: 'rgba(234,179,8,0.3)',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginBottom: 16,
    width: '100%',
  },
  ruleText: {
    fontSize: 12,
    color: '#FDE68A',
    textAlign: 'center',
    lineHeight: 18,
  },
  effectText: {
    fontSize: 12,
    color: '#FEF08A',
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 8,
    fontWeight: '700',
  },
  list: {
    width: '100%',
    maxHeight: 260,
  },
  playerButton: {
    backgroundColor: '#334155',
    padding: 14,
    borderRadius: 10,
    marginBottom: 8,
    alignItems: 'center',
  },
  playerButtonDisabled: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    opacity: 0.6,
  },
  playerButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#F1F5F9',
  },
  playerButtonTextDisabled: {
    color: '#64748B',
  },
  committedLabel: {
    marginTop: 4,
    fontSize: 11,
    color: '#94A3B8',
    textAlign: 'center',
  },
  cancelButton: {
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 24,
  },
  cancelText: {
    fontSize: 14,
    color: '#64748B',
  },
});
