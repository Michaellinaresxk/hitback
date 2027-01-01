import { useState } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';

/** Ejecuta una acción contra el servidor con guard de doble tap y aviso si falla. */
export function useStreamingAction() {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<any>) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await action();
      if (!res?.success) {
        const message = typeof res?.error === 'string' ? res.error : res?.error?.message;
        Alert.alert(t('streaming.errorTitle'), message || t('streaming.errorMessage'));
      }
    } catch (error) {
      console.error('❌ Streaming action failed:', error);
      Alert.alert(
        t('streaming.errorTitle'),
        error instanceof Error ? error.message : t('streaming.errorMessage'),
      );
    } finally {
      setBusy(false);
    }
  };

  return { busy, run };
}
