import React from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Glass, GlassButton } from '@/components/ui/Glass';
import { theme } from '@/constants/theme';

interface Player {
  id: string;
  name: string;
  availableTokens: number[];
  currentBet: number;
}

interface BettingModalProps {
  visible: boolean;
  onClose: () => void;
  players: Player[];
  currentCard: { roundNumber: number } | null;
  onPlaceBet: (playerId: string, tokenValue: number) => void;
  /** Sin él, cada apuesta se confirma al elegirla (Streaming). */
  onConfirmBets?: () => void;
}

const TOKENS = [1, 2, 3];

export default function BettingModal({
  visible,
  onClose,
  players,
  currentCard,
  onPlaceBet,
  onConfirmBets,
}: BettingModalProps) {
  const { t } = useTranslation();
  if (!visible || !currentCard) return null;

  // Quien ya gastó todos sus tokens no aparece.
  const bettors = players.filter((player) => player.currentBet > 0 || player.availableTokens?.length > 0);
  const hasAnyBet = players.some((player) => player.currentBet > 0);

  const renderTokens = (player: Player) => {
    if (player.currentBet > 0) {
      return <Text style={styles.mist}>{t('bettingModal.alreadyBet')}: +{player.currentBet}</Text>;
    }
    return (
      <View style={styles.tokens}>
        {TOKENS.map((value) => {
          const available = player.availableTokens.includes(value);
          return (
            <GlassButton
              key={value}
              label={`+${value}`}
              hint={available ? undefined : t('bettingModal.buttons.used')}
              disabled={!available}
              onPress={() => onPlaceBet(player.id, value)}
              style={styles.token}
            />
          );
        })}
      </View>
    );
  };

  return (
    <Modal visible transparent animationType='fade' onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Glass solid style={styles.card}>
          <View>
            <Text style={styles.title}>{t('bettingModal.header.title')}</Text>
            <Text style={styles.mist}>{t('bettingModal.info.oneTokenPerRound')}</Text>
          </View>
          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            {bettors.map((player) => (
              <View key={player.id} style={styles.player}>
                <Text style={styles.name}>{player.name}</Text>
                {renderTokens(player)}
              </View>
            ))}
          </ScrollView>
          {hasAnyBet && onConfirmBets && (
            <GlassButton
              primary
              label={t('bettingModal.buttons.confirmAndContinue')}
              onPress={onConfirmBets}
            />
          )}
          <GlassButton label={t('common.back')} onPress={onClose} />
        </Glass>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: theme.scrim, justifyContent: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 440, maxHeight: '88%', alignSelf: 'center', padding: 22, gap: 14 },
  title: { color: theme.ink, fontSize: 24, fontWeight: '700' },
  mist: { color: theme.mist, fontSize: 15, lineHeight: 21 },
  list: { flexGrow: 0, flexShrink: 1 },
  listContent: { gap: 18 },
  player: { gap: 8 },
  name: { color: theme.ink, fontSize: 17, fontWeight: '700' },
  tokens: { flexDirection: 'row', gap: 10 },
  token: { flex: 1, paddingHorizontal: 6 },
});
