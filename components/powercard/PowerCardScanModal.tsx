import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Glass, GlassButton } from '@/components/ui/Glass';
import { IconSymbol } from '@/components/ui/IconSymbol';
import QRScanner from '@/components/game/QRScanner';
import { theme } from '@/constants/theme';

interface PowerCardScanModalProps {
  visible: boolean;
  onClose: () => void;
  onCardScanned: (qrCode: string) => void;
  playerName: string;
}

export function PowerCardScanModal({
  visible,
  onClose,
  onCardScanned,
  playerName,
}: PowerCardScanModalProps) {
  const { t } = useTranslation();
  const [showScanner, setShowScanner] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  const isProcessingRef = useRef(false);
  const isMountedRef = useRef(true);
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ✅ Track mounted state
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (closeTimeoutRef.current) {
        clearTimeout(closeTimeoutRef.current);
      }
    };
  }, []);

  // ✅ Reset state when visibility changes
  useEffect(() => {
    if (visible && !isClosing) {
      console.log('📱 PowerCardScanModal: Opening');
      isProcessingRef.current = false;
      setShowScanner(false);
    } else if (!visible) {
      console.log('📱 PowerCardScanModal: Closing');
      setShowScanner(false);
      setIsClosing(false);
      isProcessingRef.current = false;
    }
  }, [visible, isClosing]);

  const handleScanPress = useCallback(() => {
    if (isProcessingRef.current || isClosing) return;

    console.log('📷 Opening QR Scanner');
    isProcessingRef.current = false;
    setShowScanner(true);
  }, [isClosing]);

  const handleScanSuccess = useCallback(
    (qrCode: string) => {
      // ✅ Prevent multiple callbacks
      if (isProcessingRef.current || isClosing) {
        console.log('⏳ Already processing scan, ignoring duplicate');
        return;
      }

      isProcessingRef.current = true;
      setIsClosing(true);
      console.log('🔍 Power card scanned (single):', qrCode);

      // ✅ Close scanner FIRST
      setShowScanner(false);

      // ✅ Delay para asegurar que el scanner se cerró completamente
      closeTimeoutRef.current = setTimeout(() => {
        if (isMountedRef.current) {
          console.log('📤 Calling onCardScanned');
          onCardScanned(qrCode);
        }
      }, 150);
    },
    [isClosing, onCardScanned],
  );

  const handleSkip = useCallback(() => {
    console.log('⭕ Player skipped power card scan');

    if (isProcessingRef.current || isClosing) {
      console.log('⏳ Already processing, ignoring skip');
      return;
    }

    isProcessingRef.current = true;
    setIsClosing(true);
    setShowScanner(false);

    // ✅ Delay para asegurar cleanup completo
    closeTimeoutRef.current = setTimeout(() => {
      if (isMountedRef.current) {
        onClose();
      }
    }, 100);
  }, [isClosing, onClose]);

  const handleCloseScanner = useCallback(() => {
    console.log('❌ Scanner closed by user');
    isProcessingRef.current = false;
    setShowScanner(false);
    // NO cerrar el modal principal, solo el scanner
  }, []);

  // ✅ Don't render if closing
  if (isClosing && !showScanner) {
    return null;
  }

  // ✅ Early return if not visible AND not showing scanner
  if (!visible && !showScanner) {
    return null;
  }

  // ✅ Show QR Scanner in full screen modal
  if (showScanner) {
    return (
      <QRScanner
        isVisible={true}
        onClose={handleCloseScanner}
        onScanSuccess={handleScanSuccess}
        title={t('powerCardReward.scan')}
      />
    );
  }

  // ✅ Don't render instruction modal if not visible
  if (!visible) {
    return null;
  }

  return (
    <Modal
      visible={visible && !isClosing}
      transparent
      animationType='fade'
      onRequestClose={handleSkip}
    >
      <View style={styles.overlay}>
        <Glass solid style={styles.card}>
          <IconSymbol name='qrcode' size={56} color={theme.lamp} />
          <Text style={styles.title}>{t('powerCardReward.scanTitle')}</Text>
          <Text style={styles.text}>{t('powerCardReward.threeInARow', { player: playerName })}</Text>
          <Text style={styles.text}>{t('powerCardReward.scanHint')}</Text>
          <GlassButton primary label={t('powerCardReward.scan')} onPress={handleScanPress} style={styles.button} />
          <GlassButton label={t('powerCardReward.notNow')} onPress={handleSkip} style={styles.button} />
        </Glass>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: theme.scrim, justifyContent: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 420, alignSelf: 'center', alignItems: 'center', padding: 24, gap: 12 },
  title: { color: theme.ink, fontSize: 24, fontWeight: '700', textAlign: 'center' },
  text: { color: theme.mist, fontSize: 15, lineHeight: 22, textAlign: 'center' },
  button: { alignSelf: 'stretch' },
});
