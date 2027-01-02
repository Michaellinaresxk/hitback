import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Glass, GlassButton } from '@/components/ui/Glass';
import { IconSymbol } from '@/components/ui/IconSymbol';
import { theme } from '@/constants/theme';
import type { StreamingPlayer } from './types';
import { styles } from './styles';

interface Props {
  startsOpen: boolean;
  players: StreamingPlayer[];
  /** Móviles que han ocupado un sitio, aunque ahora estén desconectados. */
  seats: { playerId: string; connected: boolean }[];
  canRelease: (playerId: string) => boolean;
  disabled: boolean;
  onRelease: (player: StreamingPlayer) => void;
}

/** Jugadores en un acordeón: así nadie libera un sitio sin querer. */
export default function StreamingPlayersPanel({ startsOpen, players, seats, canRelease, disabled, onRelease }: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(startsOpen);

  return (
    <Glass style={[local.panel, open && local.panelOpen]}>
      <Pressable
        accessibilityRole='button'
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((current) => !current)}
        style={styles.playerRow}
      >
        <Text style={styles.mist}>{t('streaming.players')}</Text>
        <View style={open && local.chevronOpen}>
          <IconSymbol name='chevron.right' size={22} color={theme.mist} />
        </View>
      </Pressable>

      {open && players.map((p) => {
        const seat = seats.find((entry) => entry.playerId === p.id);
        const online = p.connected || !!seat?.connected;
        return (
          <View key={p.id} style={styles.playerRow}>
            <View style={[local.dot, online && local.dotOn]} accessibilityLabel={t(online ? 'streaming.online' : 'streaming.offline')} />
            <View style={styles.grow}>
              <Text style={styles.playerName}>{p.name}</Text>
              <Text style={styles.mist}>{t('streaming.playerLine', { fans: p.score ?? 0, stop: p.boardPosition ?? 0 })}</Text>
            </View>
            {/* También sin conexión: es justo cuando alguien cambia de móvil. */}
            {canRelease(p.id) && (online || seat) && (
              <GlassButton label={t('streaming.release')} disabled={disabled} onPress={() => onRelease(p)} style={local.release} />
            )}
          </View>
        );
      })}
    </Glass>
  );
}

const local = StyleSheet.create({
  panel: { gap: 10, paddingVertical: 6 },
  panelOpen: { paddingBottom: 18 },
  chevronOpen: { transform: [{ rotate: '90deg' }] },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1.5, borderColor: theme.mist },
  dotOn: { backgroundColor: theme.ok, borderColor: theme.ok },
  release: { flexGrow: 0, minHeight: 44, paddingVertical: 6 },
});
