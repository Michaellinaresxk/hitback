import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { theme } from '@/constants/theme';

export default function ScreenTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={styles.wrap}>
      <Text accessibilityRole='header' style={styles.title}>{title}</Text>
      {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 22, gap: 4 },
  title: { color: theme.ink, fontSize: 32, fontWeight: '700' },
  subtitle: { color: theme.mist, fontSize: 16, lineHeight: 23 },
});
