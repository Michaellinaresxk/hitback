import {
  CARD_WIDTH,
  REACTION_CARDS,
  ReactionCardDef,
  ReactionCardPickerModalProps,
  ReactionCardType,
} from '@/constants/ReactionCard';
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
import Animated, { FadeInDown, FadeInUp, ZoomIn } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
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

  const availableCards = REACTION_CARDS.filter(
    (card) => !hiddenCards.includes(card.type),
  );

  const handleSelect = async (cardType: ReactionCardType) => {
    if (disabledCards[cardType]) return;
    try { await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); } catch {}
    onSelect(cardType, targetPlayer.id);
    onClose();
  };

  const renderCard = ({ item, index }: { item: ReactionCardDef; index: number }) => {
    const disabledReason = disabledCards[item.type];
    const isDisabled = !!disabledReason;

    return (
      <Animated.View entering={FadeInUp.delay(index * 40).duration(260).springify()}>
        <TouchableOpacity
          style={[
            styles.card,
            { borderColor: isDisabled ? 'rgba(255,255,255,0.08)' : `${item.color}55`, shadowColor: item.color },
            !isDisabled && styles.cardActive,
            isDisabled && styles.cardDisabled,
          ]}
          onPress={() => handleSelect(item.type)}
          activeOpacity={isDisabled ? 1 : 0.82}
          disabled={isDisabled}
        >
          <View style={[styles.emojiWrap, { backgroundColor: isDisabled ? 'rgba(255,255,255,0.04)' : `${item.color}18` }]}>
            <Text style={styles.cardEmoji}>{item.emoji}</Text>
          </View>
          <Text
            style={[
              styles.cardLabel,
              { color: isDisabled ? '#475569' : item.color },
            ]}
          >
            {item.label}
          </Text>
          {isDisabled ? (
            <Text style={styles.cardDescription} numberOfLines={3}>
              {disabledReason}
            </Text>
          ) : (
            <ReactionCardEffectText
              cardType={item.type}
              names={{
                holder: targetPlayer.name,
                // En MUTE el GM ya eligió al jugador al tocar su nombre.
                target: item.type === 'MUTE' ? targetPlayer.name : undefined,
                leader: leaderName,
              }}
              style={styles.cardDescription}
              numberOfLines={4}
            />
          )}
        </TouchableOpacity>
      </Animated.View>
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType='slide'
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.backdrop}
        activeOpacity={1}
        onPress={onClose}
      />

      <Animated.View entering={FadeInDown.duration(220)} style={styles.sheet}>
        {/* Handle */}
        <View style={styles.handle} />
        <View style={styles.sheetGlow} />

        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.headerKicker}>REACTION CARD</Text>
            <Text style={styles.headerTitle}>{targetPlayer.name}</Text>
            <Text style={styles.headerSubtitle}>
              {t('gameScreen.reactionPickerSubtitle', { score: targetPlayer.score })}
            </Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Text style={styles.closeText}>✕</Text>
          </TouchableOpacity>
        </View>

        {/* Grid */}
        <FlatList
          data={availableCards}
          keyExtractor={(item) => item.type}
          renderItem={renderCard}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.grid}
          scrollEnabled={availableCards.length > 6}
          showsVerticalScrollIndicator={false}
        />
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  sheet: {
    backgroundColor: '#0F172A',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingBottom: 32,
    borderTopWidth: 1,
    borderColor: 'rgba(167, 139, 250, 0.25)',
    overflow: 'hidden',
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: '#475569',
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 12,
    marginBottom: 4,
  },
  sheetGlow: {
    position: 'absolute',
    top: -40,
    alignSelf: 'center',
    width: 220,
    height: 120,
    borderRadius: 999,
    backgroundColor: 'rgba(168, 85, 247, 0.18)',
  },

  // ── Header ──
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.07)',
  },
  headerKicker: {
    fontSize: 10,
    fontWeight: '900',
    color: '#C084FC',
    letterSpacing: 1.4,
    marginBottom: 4,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 4,
  },
  closeButton: {
    padding: 8,
  },
  closeText: {
    fontSize: 18,
    color: '#64748B',
    fontWeight: '700',
  },

  // ── Grid ──
  grid: {
    padding: 16,
    gap: 10,
  },
  row: {
    gap: 10,
  },
  card: {
    width: CARD_WIDTH,
    backgroundColor: 'rgba(30,41,59,0.9)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 14,
    gap: 4,
  },
  cardActive: {
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  cardDisabled: {
    opacity: 0.35,
  },
  emojiWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  cardEmoji: {
    fontSize: 24,
  },
  cardLabel: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  cardDescription: {
    fontSize: 11,
    color: '#64748B',
    lineHeight: 15,
  },
});
