import { StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import FloatingTabButton from './FloatingTabButton';
import { theme } from '@/constants/theme';

export default function FloatingDockTabBar(props: any) {
  const { state, descriptors, navigation } = props as BottomTabBarProps & any;
  const insets = useSafeAreaInsets();

  const focusedRoute = state.routes[state.index];
  const hiddenOnRoutes = new Set(['game', 'setup-game']);
  if (hiddenOnRoutes.has(focusedRoute?.name)) {
    return null;
  }

  const handleTabPress = (route: any, isFocused: boolean) => {
    const nav = navigation || props;
    const event = nav.emit
      ? nav.emit({ type: 'tabPress', target: route.key, canPreventDefault: true })
      : { defaultPrevented: false };
    if (!isFocused && !event.defaultPrevented) {
      if (nav.navigate) nav.navigate(route.name, route.params);
      else if (props.navigateToTab) props.navigateToTab(route.key);
    }
  };

  return (
    <View style={[styles.dock, { bottom: Math.max(insets.bottom, 16) }]}>
      <BlurView intensity={45} tint='dark' style={StyleSheet.absoluteFill} />
      {state.routes
        .filter((route: any) => {
          const { options } = descriptors[route.key];
          return (options as any)?.href !== null && !hiddenOnRoutes.has(route.name);
        })
        .map((route: any) => {
          const { options } = descriptors[route.key];
          const isFocused = focusedRoute?.key === route.key;
          return (
            <FloatingTabButton
              key={route.key}
              routeName={route.name}
              label={String(options.tabBarLabel ?? options.title ?? route.name)}
              isFocused={isFocused}
              onPress={() => handleTabPress(route, isFocused)}
            />
          );
        })}
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    position: 'absolute',
    alignSelf: 'center',
    width: '88%',
    maxWidth: 420,
    height: 68,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: theme.edge,
    borderTopColor: 'rgba(255,255,255,0.34)',
    backgroundColor: 'rgba(42,58,71,0.7)',
    overflow: 'hidden',
  },
});
