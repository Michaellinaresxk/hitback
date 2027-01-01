import React, { useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Glass, GlassButton } from '@/components/ui/Glass';
import ReactionCardFace from '@/components/ui/ReactionCardFace';
import { REACTION_CARDS } from '@/constants/ReactionCard';
import { theme } from '@/constants/theme';
import { useGameStore } from '@/store/gameStore';
import ReactionCardEffectText from './ReactionCardEffectText';

interface AllianceModalProps {
  visible: boolean;
  onClose: () => void;
  lockedPlayerId?: string | null;
  onDeclare?: (player1Id: string, player2Id: string) => Promise<void> | void;
  onDissolve?: (allianceId: string) => Promise<void> | void;
}

const LABEL = REACTION_CARDS.find((card) => card.type === 'ALLIANCE')?.label ?? 'ALLIANCE';

/** Con `onDeclare` se forma el pacto; sin él solo se ven las alianzas en marcha. */
export default function AllianceModal({
  visible,
  onClose,
  lockedPlayerId = null,
  onDeclare,
  onDissolve,
}: AllianceModalProps) {
  const { t } = useTranslation();
  const players = useGameStore((s) => s.players);
  const alliances = useGameStore((s) => s.alliances);
  const dissolveAlliance = useGameStore((s) => s.dissolveAlliance);
  const getPlayerAlliance = useGameStore((s) => s.getPlayerAlliance);
  const [firstId, setFirstId] = useState<string | null>(lockedPlayerId);
  const [secondId, setSecondId] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setFirstId(lockedPlayerId);
    setSecondId(null);
  }, [visible, lockedPlayerId]);

  const nameOf = (id: string | null) => players.find((player) => player.id === id)?.name;

  const togglePlayer = (id: string) => {
    if (id === firstId) {
      if (!lockedPlayerId) setFirstId(null);
      return;
    }
    if (!firstId) setFirstId(id);
    else setSecondId(id === secondId ? null : id);
  };

  const prompt = !firstId
    ? t('allianceModal.selectFirst')
    : !secondId
      ? t('allianceModal.selectSecond')
      : `${nameOf(firstId)} + ${nameOf(secondId)}`;

  return (
    <Modal visible={visible} transparent animationType='fade' onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Glass solid style={styles.card}>
          <View style={styles.header}>
            <ReactionCardFace cardType='ALLIANCE' width={72} />
            <View style={styles.heading}>
              <Text style={styles.title}>{LABEL}</Text>
              <Text style={styles.mist}>{onDeclare ? prompt : t('allianceModal.subtitle')}</Text>
            </View>
          </View>

          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            {onDeclare ? (
              <>
                <ReactionCardEffectText
                  cardType='ALLIANCE'
                  names={{ holder: nameOf(firstId), target: nameOf(secondId) }}
                  style={styles.effect}
                />
                {players.map((player) => {
                  const selected = player.id === firstId || player.id === secondId;
                  const busy = !selected && getPlayerAlliance(player.id) !== null;
                  return (
                    <GlassButton
                      key={player.id}
                      label={player.name}
                      hint={busy ? t('allianceModal.inAlliance') : undefined}
                      selected={selected}
                      disabled={busy}
                      onPress={() => togglePlayer(player.id)}
                    />
                  );
                })}
              </>
            ) : alliances.length === 0 ? (
              <Text style={styles.mist}>{t('allianceModal.empty')}</Text>
            ) : (
              alliances.map((alliance) => (
                <View key={alliance.id} style={styles.pact}>
                  <Text style={styles.effect}>
                    {nameOf(alliance.player1Id)} + {nameOf(alliance.player2Id)}
                  </Text>
                  <Text style={styles.mist}>
                    {t(
                      alliance.roundsLeft === 1
                        ? 'allianceModal.oneRoundRemaining'
                        : 'allianceModal.multipleRoundsRemaining',
                      { count: alliance.roundsLeft },
                    )}
                  </Text>
                  <GlassButton
                    label={t('allianceModal.dissolve')}
                    onPress={() => (onDissolve ?? dissolveAlliance)(alliance.id)}
                  />
                </View>
              ))
            )}
          </ScrollView>

          {onDeclare && (
            <GlassButton
              primary
              disabled={!firstId || !secondId}
              label={t('allianceModal.declareButton')}
              onPress={() => firstId && secondId && onDeclare(firstId, secondId)}
            />
          )}
          <GlassButton label={onDeclare ? t('common.back') : t('common.close')} onPress={onClose} />
        </Glass>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: theme.scrim, justifyContent: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 420, maxHeight: '88%', alignSelf: 'center', padding: 22, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  heading: { flex: 1, gap: 4 },
  title: { color: theme.ink, fontSize: 24, fontWeight: '700' },
  mist: { color: theme.mist, fontSize: 15, lineHeight: 21 },
  effect: { color: theme.ink, fontSize: 15, lineHeight: 22 },
  list: { flexGrow: 0 },
  listContent: { gap: 10 },
  pact: { gap: 8 },
});
