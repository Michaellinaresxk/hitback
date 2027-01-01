import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { REACTION_ICON_PATHS } from '@/constants/reactionIcons';
import { gradients, theme } from '@/constants/theme';

/** Carta de Backstage en relieve, con su icono. */
export default function ReactionCardFace({ cardType, width = 84 }: { cardType: string; width?: number }) {
  const size = { width, height: width * 1.38 };
  return (
    <View style={[size, { transform: [{ perspective: 600 }, { rotateY: '14deg' }, { rotateX: '4deg' }] }]}>
      <View style={[size, styles.edge]} />
      <LinearGradient colors={gradients.raised} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[size, styles.face]}>
        <Svg width={width * 0.48} height={width * 0.48} viewBox='0 0 24 24'>
          <Path
            d={REACTION_ICON_PATHS[cardType] ?? REACTION_ICON_PATHS.SOLD_OUT}
            fill='none'
            stroke={theme.lamp}
            strokeWidth={1.5}
            strokeLinecap='round'
            strokeLinejoin='round'
          />
        </Svg>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  edge: { position: 'absolute', top: 6, left: 5, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.1)' },
  face: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
});
