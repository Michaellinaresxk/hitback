import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import * as Haptics from 'expo-haptics';
import { Glass, GlassButton } from '@/components/ui/Glass';
import ReactionCardFace from '@/components/ui/ReactionCardFace';
import {
  REACTION_CARDS,
  ReactionCardPickerModalProps,
  ReactionCardType,
} from '@/constants/ReactionCard';
import { theme } from '@/constants/theme';
import ReactionCardEffectText from './ReactionCardEffectText';

export default function ReactionCardPickerModal({
  visible,
  targetPlayer,
  disabledCards = {},
  hiddenCards = [],
  leaderName,
  onSelect,
  onClose,
}: ReactionCardPickerModalProps) {
  const { t } = useTranslation();
  if (!targetPlayer) return null;

  const handleSelect = async (cardType: ReactionCardType) => {
    try { await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); } catch {}
    onSelect(cardType, targetPlayer.id);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType='slide' onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Glass solid style={styles.sheet}>
          <View>
            <Text style={styles.title}>{targetPlayer.name}</Text>
            <Text style={styles.mist}>
              {t('gameScreen.reactionPickerSubtitle', { score: targetPlayer.score })}
            </Text>
          </View>
          <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
            {REACTION_CARDS.filter((card) => !hiddenCards.includes(card.type)).map((card) => {
              const disabledReason = disabledCards[card.type];
              return (
                <Pressable
                  key={card.type}
                  accessibilityRole='button'
                  disabled={!!disabledReason}
                  onPress={() => handleSelect(card.type)}
                  style={({ pressed }) => [
                    styles.row,
                    pressed && styles.rowPressed,
                    !!disabledReason && styles.rowDisabled,
                  ]}
                >
                  <ReactionCardFace cardType={card.type} width={48} />
                  <View style={styles.rowText}>
                    <Text style={styles.label}>{card.label}</Text>
                    {disabledReason ? (
                      <Text style={styles.mist}>{disabledReason}</Text>
                    ) : (
                      <ReactionCardEffectText
                        cardType={card.type}
                        names={{
                          holder: targetPlayer.name,
                          // En MUTE el GM ya eligió al jugador al tocar su nombre.
                          target: card.type === 'MUTE' ? targetPlayer.name : undefined,
                          leader: leaderName,
                        }}
                        style={styles.mist}
                      />
                    )}
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
          <GlassButton label={t('common.close')} onPress={onClose} style={styles.close} />
        </Glass>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: theme.scrim, justifyContent: 'flex-end', padding: 12 },
  sheet: { width: '100%', maxWidth: 560, maxHeight: '86%', alignSelf: 'center', gap: 12 },
  title: { color: theme.ink, fontSize: 24, fontWeight: '700' },
  mist: { color: theme.mist, fontSize: 14, lineHeight: 20 },
  list: { flexGrow: 0, flexShrink: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: theme.glass,
  },
  rowPressed: { backgroundColor: theme.glass, borderRadius: 14 },
  rowDisabled: { opacity: 0.45 },
  rowText: { flex: 1, gap: 2 },
  label: { color: theme.ink, fontSize: 16, fontWeight: '700' },
  close: { flexGrow: 0 },
});
