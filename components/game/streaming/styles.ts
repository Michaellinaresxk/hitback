import { StyleSheet } from 'react-native';
import { theme } from '@/constants/theme';

export const styles = StyleSheet.create({
  panel: { gap: 14 },
  tight: { gap: 4 },
  title: { color: theme.ink, fontSize: 22, fontWeight: '700' },
  question: { color: theme.ink, fontSize: 24, fontWeight: '700', lineHeight: 31 },
  text: { color: theme.ink, fontSize: 16, lineHeight: 23 },
  mist: { color: theme.mist, fontSize: 15, lineHeight: 22 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  grow: { flex: 1 },
  playerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44 },
  playerName: { color: theme.ink, fontSize: 16, fontWeight: '600' },
});
