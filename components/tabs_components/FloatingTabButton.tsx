import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/constants/theme';

interface FloatingTabButtonProps {
  routeName: string;
  label: string;
  isFocused: boolean;
  onPress: () => void;
}

const iconMap: Record<string, keyof typeof Ionicons.glyphMap> = {
  index: 'home-outline',
  settings: 'options-outline',
  help: 'book-outline',
};

export default function FloatingTabButton({ routeName, label, isFocused, onPress }: FloatingTabButtonProps) {
  const color = isFocused ? theme.ink : theme.mist;
  return (
    <Pressable
      accessibilityRole='tab'
      accessibilityState={{ selected: isFocused }}
      onPress={onPress}
      style={[styles.tab, isFocused && styles.tabActive]}
    >
      <Ionicons name={iconMap[routeName] ?? 'ellipse-outline'} size={21} color={color} />
      <Text style={[styles.label, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tab: { flex: 1, height: 52, borderRadius: 19, alignItems: 'center', justifyContent: 'center', gap: 2 },
  tabActive: { backgroundColor: theme.glassStrong },
  label: { fontSize: 12, fontWeight: '600' },
});
