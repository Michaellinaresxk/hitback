// components/PowerCardItem.tsx
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { IconSymbol } from '@/components/ui/IconSymbol';
import { PowerCard } from '@/types/game.types';
import { theme } from '@/constants/theme';

interface PowerCardItemProps {
  card: PowerCard;
  onUse?: () => void;
  showDetails?: boolean;
  compact?: boolean;
}

/**
 * 🎴 POWER CARD ITEM
 *
 * Componente para mostrar una PowerCard individual
 * - Versión compacta para listas
 * - Versión detallada para modales
 * - Estados visuales (disponible/usada/activa)
 *
 * ✅ CLEAN COMPONENT: Reutilizable, estados claros
 */
export const PowerCardItem: React.FC<PowerCardItemProps> = ({
  card,
  onUse,
  showDetails = true,
  compact = false,
}) => {
  const isAvailable = card.currentUses < card.usageLimit;
  const usesLeft = card.usageLimit - card.currentUses;

  // Mapeo de tipos a colores
  const getCardColor = (type: string) => {
    const colors: Record<string, string> = {
      replay: '#ffe66d',   // Amarillo - Replay x2
      festival: '#ff9f43', // Naranja - Festival
    };
    return colors[type.toLowerCase()] ?? '#FFD700';
  };

  const cardColor = getCardColor(card.type);

  if (compact) {
    return (
      <View
        style={[styles.compactCard, !isAvailable && styles.compactCardUsed]}
      >
        <View style={styles.compactIconWrap}>
          <IconSymbol name='bolt.fill' size={16} color={cardColor} />
        </View>
        <View style={styles.compactInfo}>
          <Text style={styles.compactName} numberOfLines={1}>
            {card.name}
          </Text>
          <Text
            style={[styles.compactUses, !isAvailable && styles.compactUsesUsed]}
          >
            {isAvailable ? `${usesLeft} left` : 'USED'}
          </Text>
        </View>
        {card.isActive && <View style={styles.compactActiveDot} />}
      </View>
    );
  }

  return (
    <TouchableOpacity
      style={[
        styles.card,
        { borderColor: cardColor },
        !isAvailable && styles.cardUsed,
        card.isActive && styles.cardActive,
      ]}
      onPress={onUse}
      disabled={!isAvailable || !onUse}
      activeOpacity={0.7}
    >
      {/* Header */}
      <View style={styles.cardHeader}>
        <View style={[styles.cardIconWrap, { backgroundColor: `${cardColor}22` }]}>
          <IconSymbol name='bolt.fill' size={26} color={cardColor} />
        </View>
        {card.isActive && (
          <View style={[styles.badge, { backgroundColor: cardColor }]}>
            <Text style={styles.badgeText}>ACTIVA</Text>
          </View>
        )}
      </View>

      {/* Name */}
      <Text style={styles.cardName}>{card.name}</Text>

      {/* Type */}
      <View
        style={[styles.typeContainer, { backgroundColor: `${cardColor}20` }]}
      >
        <Text style={[styles.typeText, { color: cardColor }]}>{card.type}</Text>
      </View>

      {/* Description */}
      {showDetails && (
        <Text style={styles.description}>{card.description}</Text>
      )}

      {/* Uses */}
      <View style={styles.footer}>
        <View
          style={[
            styles.usesContainer,
            !isAvailable && styles.usesContainerUsed,
          ]}
        >
          <Text
            style={[styles.usesLabel, !isAvailable && styles.usesLabelUsed]}
          >
            {isAvailable ? 'USOS:' : 'AGOTADA'}
          </Text>
          {isAvailable && (
            <Text style={styles.usesValue}>
              {usesLeft}/{card.usageLimit}
            </Text>
          )}
        </View>
      </View>

      {/* Use Button */}
      {isAvailable && onUse && (
        <TouchableOpacity
          style={[styles.useButton, { backgroundColor: cardColor }]}
          onPress={onUse}
          activeOpacity={0.8}
        >
          <Text style={styles.useButtonText}>USAR CARTA</Text>
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  // Full Card Styles
  card: {
    backgroundColor: theme.glass,
    borderRadius: 16,
    padding: 16,
    marginVertical: 8,
    borderWidth: 3,
    minHeight: 200,
    position: 'relative',
  },
  cardUsed: {
    backgroundColor: theme.glass,
    borderColor: theme.edge,
    opacity: 0.6,
  },
  cardActive: {
    backgroundColor: theme.glass,
    shadowColor: theme.shadow,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 12,
    elevation: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: theme.ink,
  },
  cardName: {
    fontSize: 22,
    fontWeight: 'bold',
    color: theme.ink,
    marginBottom: 8,
  },
  typeContainer: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginBottom: 12,
  },
  typeText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  description: {
    fontSize: 14,
    color: theme.mist,
    lineHeight: 20,
    marginBottom: 16,
  },
  footer: {
    marginTop: 'auto',
  },
  usesContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: theme.glass,
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  usesContainerUsed: {
    backgroundColor: theme.glass,
  },
  usesLabel: {
    fontSize: 14,
    fontWeight: 'bold',
    color: theme.lamp,
  },
  usesLabelUsed: {
    color: theme.mist,
  },
  usesValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: theme.lamp,
  },
  useButton: {
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  useButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: theme.ink,
  },

  // Compact Card Styles
  compactCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.glass,
    borderRadius: 12,
    padding: 12,
    marginVertical: 4,
    borderWidth: 2,
    borderColor: theme.edge,
  },
  compactCardUsed: {
    backgroundColor: theme.glass,
    borderColor: theme.edge,
    opacity: 0.5,
  },
  compactIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  compactInfo: {
    flex: 1,
  },
  compactName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: theme.ink,
    marginBottom: 2,
  },
  compactUses: {
    fontSize: 12,
    color: theme.lamp,
  },
  compactUsesUsed: {
    color: theme.mist,
  },
  compactActiveDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: theme.okSoft,
    marginLeft: 8,
  },
});
