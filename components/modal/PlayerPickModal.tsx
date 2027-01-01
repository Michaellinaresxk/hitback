import React from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Glass, GlassButton } from '@/components/ui/Glass';
import ReactionCardFace from '@/components/ui/ReactionCardFace';
import { REACTION_CARDS, type ReactionCardType } from '@/constants/ReactionCard';
import { theme } from '@/constants/theme';
import ReactionCardEffectText from './ReactionCardEffectText';

interface Props {
  visible: boolean;
  cardType: ReactionCardType;
  prompt: string;
  holderId: string;
  holderName?: string;
  players: { id: string; name: string }[];
  /** Jugadores que ya no se pueden elegir y el motivo que se muestra. */
  busyPlayerIds?: string[];
  busyLabel?: string;
  onSelect: (playerId: string) => void;
  onClose: () => void;
}

/** Elegir al otro jugador de una Reaction Card (dúo, duelo, contrato…). */
export default function PlayerPickModal({
  visible,
  cardType,
  prompt,
  holderId,
  holderName,
  players,
  busyPlayerIds = [],
  busyLabel,
  onSelect,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const label = REACTION_CARDS.find((card) => card.type === cardType)?.label ?? cardType;

  return (
    <Modal visible={visible} transparent animationType='fade' onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Glass solid style={styles.card}>
          <View style={styles.header}>
            <ReactionCardFace cardType={cardType} width={72} />
            <View style={styles.heading}>
              <Text style={styles.title}>{label}</Text>
              <Text style={styles.mist}>{prompt}</Text>
            </View>
          </View>
          <ReactionCardEffectText cardType={cardType} names={{ holder: holderName }} style={styles.effect} />
          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            {players
              .filter((player) => player.id !== holderId)
              .map((player) => {
                const busy = busyPlayerIds.includes(player.id);
                return (
                  <GlassButton
                    key={player.id}
                    label={player.name}
                    hint={busy ? busyLabel : undefined}
                    disabled={busy}
                    onPress={() => onSelect(player.id)}
                  />
                );
              })}
          </ScrollView>
          <GlassButton label={t('common.back')} onPress={onClose} />
        </Glass>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: theme.scrim, justifyContent: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 420, maxHeight: '88%', alignSelf: 'center', padding: 22, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  heading: { flex: 1, gap: 4 },
  title: { color: theme.ink, fontSize: 24, fontWeight: '700' },
  mist: { color: theme.mist, fontSize: 15, lineHeight: 21 },
  effect: { color: theme.ink, fontSize: 15, lineHeight: 22 },
  list: { flexGrow: 0 },
  listContent: { gap: 10 },
});
