import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Single source of truth for the backend base URL.
 *
 * Priority:
 * 1. EXPO_PUBLIC_HITBACK_API_URL (set in .env / EAS env) — recommended
 * 2. Expo dev hostUri (same machine running `expo start`) — works on device & simulator
 * 3. Android emulator loopback (10.0.2.2)
 * 4. localhost (iOS simulator / web on same machine)
 */
export function getApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_HITBACK_API_URL?.trim();
  if (configured) return configured.replace(/\/$/, '');

  if (__DEV__) {
    const hostUri =
      (Constants.expoConfig as any)?.hostUri ??
      (Constants as any)?.expoGoConfig?.debuggerHost ??
      (Constants as any)?.manifest2?.extra?.expoClient?.hostUri ??
      (Constants as any)?.manifest?.debuggerHost;

    if (typeof hostUri === 'string' && hostUri.length > 0) {
      const host = hostUri.split(':')[0];
      if (host && host !== 'localhost' && host !== '127.0.0.1') {
        return `http://${host}:3000`;
      }
      // hostUri points to localhost — fall through to platform-specific default
    }

    if (Platform.OS === 'android') {
      // Android emulator cannot reach host machine via localhost
      return 'http://10.0.2.2:3000';
    }

    return 'http://localhost:3000';
  }

  // Production default — override with EXPO_PUBLIC_HITBACK_API_URL
  return 'https://api.hitback.game';
}
