import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { IconSymbol } from '@/components/ui/IconSymbol';
import { theme } from '@/constants/theme';

interface BettingPhaseProps {
  bettingStatus: {
    isActive: boolean;
    urgentTime: boolean;
    timeLeft: number;
  };
  onOpenBetting: () => void;
  onEndBetting: () => void;
}

export const BettingPhase: React.FC<BettingPhaseProps> = ({
  bettingStatus,
  onOpenBetting,
  onEndBetting,
}) => {
  if (!bettingStatus.isActive) return null;

  return (
    <View
      style={[
        styles.container,
        bettingStatus.urgentTime && styles.urgentContainer,
      ]}
    >
      <View style={styles.header}>
        <Text style={styles.title}>TIEMPO DE APUESTAS</Text>
        <Text
          style={[styles.timer, bettingStatus.urgentTime && styles.timerUrgent]}
        >
          {bettingStatus.timeLeft}s
        </Text>
      </View>

      <Text style={styles.instructions}>
        Los jugadores pueden poner sus tokens en la mesa
      </Text>

      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.registerBetsButton}
          onPress={onOpenBetting}
        >
          <IconSymbol name='bitcoinsign.circle.fill' size={18} color={theme.ink} />
          <Text style={styles.registerBetsText}>Registrar Apuestas</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.endBettingButton}
          onPress={onEndBetting}
        >
          <IconSymbol name='checkmark.circle' size={18} color={theme.ink} />
          <Text style={styles.endBettingText}>Terminar</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.progressContainer}>
        <View
          style={[
            styles.progress,
            { width: `${(bettingStatus.timeLeft / 30) * 100}%` },
            bettingStatus.urgentTime && styles.progressUrgent,
          ]}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: theme.badSoft,
    margin: 20,
    padding: 20,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: theme.badEdge,
    alignItems: 'center',
  },
  urgentContainer: {
    backgroundColor: theme.badSoft,
    borderColor: theme.badEdge,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.bad,
  },
  timer: {
    fontSize: 24,
    fontWeight: '700',
    color: theme.ink,
    backgroundColor: theme.badSoft,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
  },
  timerUrgent: {
    backgroundColor: theme.badSoft,
  },
  instructions: {
    fontSize: 14,
    color: theme.ink,
    textAlign: 'center',
    marginBottom: 16,
    opacity: 0.9,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    marginBottom: 12,
  },
  registerBetsButton: {
    flex: 2,
    backgroundColor: theme.badSoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 12,
  },
  registerBetsText: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.ink,
    marginLeft: 6,
  },
  endBettingButton: {
    flex: 1,
    backgroundColor: theme.glass,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 12,
  },
  endBettingText: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.ink,
    marginLeft: 4,
  },
  progressContainer: {
    width: '100%',
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progress: {
    height: '100%',
    backgroundColor: theme.badSoft,
  },
  progressUrgent: {
    backgroundColor: theme.badSoft,
  },
});
