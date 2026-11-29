import React from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import ReactionCardEffectText from './ReactionCardEffectText';

// ═══════════════════════════════════════════════════════════════════════════
// TIPOS
// ═══════════════════════════════════════════════════════════════════════════

interface LossStreakModalProps {
  visible: boolean;
  playerNames: string[]; // ← array de jugadores con B-SIDE activo
  onClose: () => void;
  /** 'digital' = streaming (no physical deck). 'physical'/null = vinyl/physical deck. */
  playMode?: 'physical' | 'digital' | null;
}

// ═══════════════════════════════════════════════════════════════════════════
// COMPONENTE
// ═══════════════════════════════════════════════════════════════════════════

export default function LossStreakModal({
  visible,
  playerNames,
  onClose,
  playMode = null,
}: LossStreakModalProps) {
  const { t } = useTranslation();
  const isMultiple = playerNames.length > 1;
  const isDigital = playMode === 'digital';

  return (
    <Modal
      visible={visible}
      transparent
      animationType='fade'
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.emoji}>🎶</Text>

          <Text style={styles.title}>{t('lossStreakModal.title')}</Text>

          <Text style={styles.subtitle}>
            {isMultiple
              ? t('lossStreakModal.multiplePlayers', {
                  count: playerNames.length,
                })
              : t('lossStreakModal.singlePlayer')}
          </Text>

          {/* Lista de jugadores */}
          <View style={styles.playersList}>
            {playerNames.map((name) => (
              <View key={name} style={styles.playerRow}>
                <Text style={styles.playerName}>{name}</Text>
                <View style={styles.bonusTag}>
                  <Text style={styles.bonusTagText}>
                    {t('lossStreakModal.bonus')}
                  </Text>
                </View>
              </View>
            ))}
          </View>

          <View style={styles.effectsBox}>
            <Text style={styles.effectLabel}>
              {t('backstage.effectLabel')}
            </Text>
            {playerNames.map((name) => (
              <ReactionCardEffectText
                key={name}
                cardType='B_SIDE'
                names={{ player: name }}
                style={styles.effectText}
              />
            ))}
          </View>

          <Text style={styles.instruction}>
            {isDigital
              ? isMultiple
                ? t('lossStreakModal.digitalMultipleInstruction')
                : t('lossStreakModal.digitalSingleInstruction')
              : isMultiple
                ? t('lossStreakModal.multipleInstruction')
                : t('lossStreakModal.singleInstruction')}
          </Text>

          <TouchableOpacity
            style={styles.button}
            onPress={onClose}
            activeOpacity={0.85}
          >
            <Text style={styles.buttonText}>
              {isDigital
                ? isMultiple
                  ? t('lossStreakModal.digitalMultipleDelivered')
                  : t('lossStreakModal.digitalSingleDelivered')
                : isMultiple
                  ? t('lossStreakModal.multipleDelivered')
                  : t('lossStreakModal.singleDelivered')}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════════════════════

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    backgroundColor: '#1E293B',
    width: '88%',
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    gap: 12,
    borderWidth: 2,
    borderColor: 'rgba(234, 179, 8, 0.5)',
  },
  emoji: {
    fontSize: 56,
  },
  title: {
    fontSize: 24,
    fontWeight: '900',
    color: '#FCD34D',
    letterSpacing: 2,
  },
  subtitle: {
    fontSize: 14,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 20,
  },

  // ── Lista de jugadores ────────────────────────────────────────────────
  playersList: {
    width: '100%',
    gap: 8,
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(234, 179, 8, 0.08)',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(234, 179, 8, 0.2)',
  },
  playerName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  bonusTag: {
    backgroundColor: 'rgba(234, 179, 8, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(234, 179, 8, 0.35)',
  },
  bonusTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FCD34D',
  },

  effectsBox: {
    width: '100%',
    backgroundColor: 'rgba(234, 179, 8, 0.08)',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(234, 179, 8, 0.2)',
  },
  effectLabel: {
    color: '#FCD34D',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 4,
  },
  effectText: {
    color: '#F8FAFC',
    fontSize: 12,
    lineHeight: 18,
  },
  instruction: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  button: {
    backgroundColor: '#EAB308',
    paddingVertical: 14,
    borderRadius: 14,
    width: '100%',
    alignItems: 'center',
    marginTop: 4,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#000000',
  },
});
