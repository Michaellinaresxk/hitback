import React from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassButton } from '@/components/ui/Glass';
import { REACTION_CARDS } from '@/constants/ReactionCard';
import { getReactionImage } from '@/constants/reactionImages';
import { theme } from '@/constants/theme';
import type { ReactionEvent } from '@/types/backstage.types';
import ReactionResultText from './ReactionResultText';

interface Props {
  event: ReactionEvent | null;
  /** Con los mismos ids que usa el evento (los del backend). */
  players: { id: string; name: string }[];
  onContinue: () => void;
}

/** Vinilo no tiene tele: la portada de la revista sale aquí, con la historia y el efecto. */
export default function ReactionCoverModal({ event, players, onContinue }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  if (!event) return null;

  const def = REACTION_CARDS.find((card) => card.type === event.cardType);
  const nameOf = (id?: string | null) =>
    players.find((player) => player.id === id)?.name ?? t('backstage.somebody');
  const headline = t(`backstage.stories.${event.cardType}.${event.story ?? 0}`, {
    holder: nameOf(event.sourcePlayerId),
    target: nameOf(event.targetPlayerId),
    leader: nameOf(event.leaderId),
    recipient: nameOf(event.recipientId),
  });

  return (
    <Modal visible animationType='fade' presentationStyle='fullScreen' onRequestClose={onContinue}>
      <View style={styles.screen}>
        <Image source={getReactionImage(event.cardType)} style={StyleSheet.absoluteFill} contentFit='cover' transition={250} />
        <LinearGradient
          colors={[theme.scrim, theme.clear, theme.hazeDeep]}
          locations={[0, 0.32, 0.84]}
          style={StyleSheet.absoluteFill}
        />
        <ScrollView
          contentContainerStyle={[styles.page, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 }]}
        >
          <View style={styles.story}>
            <Text style={styles.magazine} numberOfLines={1} adjustsFontSizeToFit>{t('backstage.title')}</Text>
            <Text style={styles.headline}>{headline.charAt(0).toUpperCase() + headline.slice(1)}</Text>
          </View>
          {/* Lo que hace la carta es lo que todos tienen que leer. */}
          <View style={styles.panel}>
            <Text style={styles.card}>{def?.emoji} {def?.label ?? event.cardType}</Text>
            <ReactionResultText event={event} players={players} style={styles.effect} />
          </View>
          {/* En su propia fila: GlassButton crece para llenar el espacio. */}
          <View style={styles.action}>
            <GlassButton primary label={t('common.continue')} onPress={onContinue} />
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.hazeDeep },
  page: { flexGrow: 1, justifyContent: 'space-between', gap: 24, paddingHorizontal: 20 },
  magazine: { color: theme.lamp, fontSize: 76, lineHeight: 84, fontWeight: '800', letterSpacing: -4 },
  action: { flexDirection: 'row' },
  story: { gap: 10 },
  panel: { alignItems: 'center', gap: 16, padding: 24, borderRadius: 20, backgroundColor: theme.hazeDeep },
  headline: { color: theme.ink, fontSize: 27, lineHeight: 31, fontWeight: '800', letterSpacing: -0.5 },
  card: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: theme.lamp,
    color: theme.onLamp,
    fontSize: 17,
    fontWeight: '700',
    transform: [{ rotate: '-2deg' }],
  },
  effect: { color: theme.ink, fontSize: 27, lineHeight: 34, fontWeight: '700', textAlign: 'center' },
});
