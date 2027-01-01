import React, { useEffect } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { theme } from '@/constants/theme';

const GROOVES = [47, 43, 39, 35, 31, 27, 23];

/** Disco en perspectiva. Gira mientras suena la música. */
export default function Vinyl({ size, playing = false }: { size: number; playing?: boolean }) {
  const reducedMotion = useReducedMotion();
  const angle = useSharedValue(0);

  useEffect(() => {
    angle.value = 0;
    if (playing && !reducedMotion) {
      angle.value = withRepeat(withTiming(360, { duration: 4000, easing: Easing.linear }), -1);
    }
  }, [angle, playing, reducedMotion]);

  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));

  return (
    <View
      pointerEvents='none'
      accessibilityElementsHidden
      importantForAccessibility='no-hide-descendants'
      style={{ width: size, height: size, transform: [{ perspective: 900 }, { rotateX: '52deg' }, { rotateZ: '-18deg' }] }}
    >
      <View style={{ position: 'absolute', top: 7, left: 3, width: size, height: size, borderRadius: size / 2, backgroundColor: '#33434F' }} />
      <Animated.View style={[{ width: size, height: size }, spin]}>
        <Svg width={size} height={size} viewBox='0 0 100 100'>
          <Defs>
            <LinearGradient id='disc' x1='0' y1='0' x2='1' y2='1'>
              <Stop offset='0' stopColor='#4B5B67' />
              <Stop offset='0.35' stopColor='#1D2933' />
              <Stop offset='0.65' stopColor='#1A242D' />
              <Stop offset='1' stopColor='#43525D' />
            </LinearGradient>
            <LinearGradient id='label' x1='0' y1='0' x2='1' y2='1'>
              <Stop offset='0' stopColor='#F8DCB7' />
              <Stop offset='1' stopColor='#D09D66' />
            </LinearGradient>
          </Defs>
          <Circle cx='50' cy='50' r='49.5' fill='url(#disc)' stroke='rgba(255,255,255,0.25)' strokeWidth='0.5' />
          {GROOVES.map((r) => (
            <Circle key={r} cx='50' cy='50' r={r} fill='none' stroke='rgba(255,255,255,0.08)' strokeWidth='0.5' />
          ))}
          <Circle cx='50' cy='50' r='16' fill='url(#label)' />
          <Circle cx='50' cy='50' r='2' fill={theme.hazeDeep} />
        </Svg>
      </Animated.View>
    </View>
  );
}
