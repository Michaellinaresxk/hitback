import React from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Vinyl from '@/components/ui/Vinyl';
import { gradients, theme } from '@/constants/theme';

/** Fondo común a todas las pantallas. */
export function Scene() {
  const { width } = useWindowDimensions();
  const size = Math.min(width * 1.1, 620);
  return (
    <View pointerEvents='none' style={[StyleSheet.absoluteFill, styles.scene]}>
      <LinearGradient colors={gradients.scene} start={{ x: 0.9, y: 0 }} end={{ x: 0.2, y: 0.9 }} style={StyleSheet.absoluteFill} />
      <View style={{ position: 'absolute', right: -size * 0.35, bottom: -size * 0.4, opacity: 0.12 }}>
        <Vinyl size={size} />
      </View>
    </View>
  );
}

interface GlassProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Fondo opaco para diálogos, donde detrás hay otra pantalla. */
  solid?: boolean;
}

export function Glass({ children, style, solid = false }: GlassProps) {
  return (
    <View style={[styles.glass, style]}>
      <LinearGradient
        pointerEvents='none'
        colors={solid ? gradients.panel : gradients.glass}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={[StyleSheet.absoluteFill, styles.fill]}
      />
      {children}
    </View>
  );
}

interface GlassButtonProps {
  label: string;
  hint?: string;
  onPress: () => void;
  /** Solo para la acción principal de la pantalla. */
  primary?: boolean;
  selected?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function GlassButton({ label, hint, onPress, primary, selected, disabled, style }: GlassButtonProps) {
  return (
    <Pressable
      accessibilityRole='button'
      accessibilityState={{ disabled: !!disabled, selected: !!selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        primary && styles.buttonPrimary,
        selected && styles.buttonSelected,
        pressed && styles.buttonPressed,
        disabled && styles.buttonDisabled,
        style,
      ]}
    >
      <LinearGradient
        pointerEvents='none'
        colors={primary ? gradients.lamp : gradients.glass}
        style={[StyleSheet.absoluteFill, styles.buttonFill]}
      />
      <Text style={[styles.buttonLabel, primary && styles.onLamp]}>{label}</Text>
      {!!hint && <Text style={[styles.buttonHint, primary && styles.onLamp]}>{hint}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scene: { backgroundColor: theme.hazeDeep, overflow: 'hidden' },
  glass: {
    borderRadius: 26,
    padding: 18,
    borderWidth: 1,
    borderColor: theme.edge,
    borderTopColor: 'rgba(255,255,255,0.32)',
    shadowColor: theme.shadow,
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
  },
  fill: { borderRadius: 25 },
  button: {
    minHeight: 50,
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: theme.edge,
    borderTopColor: 'rgba(255,255,255,0.34)',
    borderBottomWidth: 4,
    borderBottomColor: 'rgba(8,13,18,0.55)',
  },
  buttonFill: { borderRadius: 15 },
  buttonPrimary: { borderColor: '#F8DCB7', borderBottomColor: '#A97B4B' },
  buttonSelected: { borderColor: theme.lamp, borderTopColor: theme.lamp },
  buttonPressed: { transform: [{ translateY: 3 }], borderBottomWidth: 1, marginBottom: 3 },
  buttonDisabled: { opacity: 0.45 },
  buttonLabel: { color: theme.ink, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  buttonHint: { color: theme.mist, fontSize: 13, marginTop: 2, textAlign: 'center' },
  onLamp: { color: theme.onLamp },
});
