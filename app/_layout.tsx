import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { Text, View } from 'react-native';
import i18n, { i18nReady } from '@/i18n';
import { Scene } from '@/components/ui/Glass';
import { theme } from '@/constants/theme';

// El fondo lo pinta <Scene />, no el navegador.
const navigationTheme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: 'transparent', text: theme.ink, primary: theme.lamp },
};

export default function RootLayout() {
  const [translationsReady, setTranslationsReady] = React.useState(
    i18n.isInitialized,
  );
  const [translationError, setTranslationError] = React.useState(false);
  const [loaded] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  React.useEffect(() => {
    let active = true;
    i18nReady.then(
      () => {
        if (active) setTranslationsReady(true);
      },
      (error) => {
        console.error('Unable to initialize translations:', error);
        if (active) setTranslationError(true);
      },
    );

    return () => {
      active = false;
    };
  }, []);

  if (!loaded || (!translationsReady && !translationError)) {
    return null;
  }

  if (translationError) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24 }}>
        <Text>HITBACK could not start. Please close it and open it again.</Text>
      </View>
    );
  }

  return (
    <ThemeProvider value={navigationTheme}>
      <View style={{ flex: 1 }}>
        <Scene />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }}>
          <Stack.Screen name='(tabs)' />
          <Stack.Screen name='+not-found' />
        </Stack>
      </View>
      <StatusBar style='light' />
    </ThemeProvider>
  );
}
