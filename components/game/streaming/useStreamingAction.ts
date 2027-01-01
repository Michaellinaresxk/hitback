import { useState } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';

/** Ejecuta una acción con guard de doble tap y un aviso que entienda el jugador. */
export function useStreamingAction() {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<any>) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await action();
      if (!res?.success) throw new Error(res?.error?.message ?? res?.error ?? 'Streaming action rejected');
    } catch (error) {
      console.error('❌ Streaming action failed:', error);
      Alert.alert(t('streaming.errorTitle'), t('streaming.errorMessage'));
    } finally {
      setBusy(false);
    }
  };

  return { busy, run };
}
