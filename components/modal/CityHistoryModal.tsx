import React from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Glass, GlassButton } from '@/components/ui/Glass';
import { theme } from '@/constants/theme';
import { useVisitedCities } from '@/hooks/useVisitedCities';
import { useGameStore } from '@/store/gameStore';

interface CityHistoryModalProps {
  visible: boolean;
  onClose: () => void;
  playerId?: string;
}

export default function CityHistoryModal({ visible, onClose, playerId }: CityHistoryModalProps) {
  const { t } = useTranslation();
  const firstPlayerId = useGameStore((s) => s.players[0]?.id);
  const { visitedCities, playerName } = useVisitedCities(playerId || firstPlayerId || 'player_1');

  if (!visible) return null;

  return (
    <Modal visible transparent animationType='fade' onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Glass solid style={styles.card}>
          <View>
            <Text style={styles.title}>{t('tour.ui.history')}</Text>
            <Text style={styles.mist}>{playerName}</Text>
          </View>
          <ScrollView style={styles.list}>
            {visitedCities.length === 0 ? (
              <Text style={styles.mist}>{t('tour.noCitiesVisited')}</Text>
            ) : (
              visitedCities.map((city) => (
                <View key={`${city.cityId}-${city.position}`} style={styles.city}>
                  <Text style={styles.stop}>{city.position}</Text>
                  <View style={styles.cityText}>
                    <Text style={styles.name}>{city.name}</Text>
                    <Text style={styles.mist}>{[city.venue, city.country].filter(Boolean).join(', ')}</Text>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
          <GlassButton label={t('common.close')} onPress={onClose} />
        </Glass>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: theme.scrim, justifyContent: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 440, maxHeight: '86%', alignSelf: 'center', gap: 14 },
  title: { color: theme.ink, fontSize: 24, fontWeight: '700' },
  mist: { color: theme.mist, fontSize: 14, lineHeight: 20 },
  list: { flexGrow: 0, flexShrink: 1 },
  city: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10 },
  stop: { width: 28, color: theme.mist, fontSize: 18, fontWeight: '700', textAlign: 'center' },
  cityText: { flex: 1 },
  name: { color: theme.ink, fontSize: 16, fontWeight: '700' },
});
