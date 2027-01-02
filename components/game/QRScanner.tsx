import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  Alert,
  StatusBar,
  Dimensions,
  Modal,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useTranslation } from 'react-i18next';
import { IconSymbol } from '@/components/ui/IconSymbol';
import { theme } from '@/constants/theme';

const { width, height } = Dimensions.get('window');

interface RealQRScannerProps {
  onScanSuccess: (qrData: string) => void;
  onClose: () => void;
  isVisible: boolean;
  title?: string;
  /** Por defecto acepta las cartas HITBACK. */
  isValid?: (qrData: string) => boolean;
  instruction?: string;
  permissionText?: string;
  invalidText?: string;
}

const isHitbackCard = (qrData: string) => qrData.startsWith('HITBACK_');

export default function QRScanner({
  onScanSuccess,
  onClose,
  isVisible,
  title,
  isValid = isHitbackCard,
  instruction,
  permissionText,
  invalidText,
}: RealQRScannerProps) {
  const { t } = useTranslation();
  const [permission, requestPermission] = useCameraPermissions();
  const resolvedTitle = title ?? t('scanner.title');
  const [scanned, setScanned] = useState(false);
  const [flashEnabled, setFlashEnabled] = useState(false);
  // ✅ CRITICAL: Estado para controlar si la cámara debe estar activa
  const [cameraActive, setCameraActive] = useState(false);

  const isProcessingRef = useRef(false);
  const isMountedRef = useRef(true);
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ✅ Track mounted state
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      isProcessingRef.current = false;
      // ✅ Limpiar timeout al desmontar
      if (closeTimeoutRef.current) {
        clearTimeout(closeTimeoutRef.current);
      }
    };
  }, []);

  // ✅ Controlar activación de cámara basado en visibilidad
  useEffect(() => {
    if (isVisible) {
      // Activar cámara con pequeño delay para asegurar que el modal está visible
      const timer = setTimeout(() => {
        if (isMountedRef.current) {
          setCameraActive(true);
          setScanned(false);
          isProcessingRef.current = false;
        }
      }, 100);
      return () => clearTimeout(timer);
    } else {
      // ✅ CRITICAL: Desactivar cámara PRIMERO
      setCameraActive(false);
      setScanned(false);
      isProcessingRef.current = false;
    }
  }, [isVisible]);

  // ✅ Request camera permissions
  useEffect(() => {
    if (isVisible && !permission?.granted) {
      requestPermission();
    }
  }, [isVisible, permission?.granted, requestPermission]);

  const handleBarcodeScanned = useCallback(
    ({ data }: { data: string }) => {
      // ✅ Prevent multiple scans
      if (scanned || isProcessingRef.current || !cameraActive) {
        return;
      }

      console.log('📷 QR Code scanned:', data);
      setScanned(true);
      isProcessingRef.current = true;

      // ✅ CRITICAL: Desactivar cámara INMEDIATAMENTE después de escanear
      setCameraActive(false);

      if (isValid(data)) {
        console.log('✅ Valid HITBACK QR code');

        // ✅ Delay para asegurar que la cámara se detuvo
        closeTimeoutRef.current = setTimeout(() => {
          if (isMountedRef.current) {
            onScanSuccess(data);
          }
        }, 100);
      } else {
        console.log('❌ Invalid QR code format');
        Alert.alert(t('scanner.invalidQrTitle'), invalidText ?? t('scanner.invalidQrMessage'), [
          {
            text: 'OK',
            onPress: () => {
              if (isMountedRef.current) {
                setScanned(false);
                isProcessingRef.current = false;
                setCameraActive(true); // Reactivar cámara
              }
            },
          },
        ]);
      }
    },
    [scanned, cameraActive, onScanSuccess, isValid, invalidText, t],
  );

  const handleClose = useCallback(() => {
    console.log('❌ QRScanner: Close button pressed');

    // ✅ CRITICAL: Desactivar cámara ANTES de cerrar
    setCameraActive(false);
    isProcessingRef.current = true;
    setScanned(false);

    // ✅ Dar tiempo para que la cámara se detenga
    closeTimeoutRef.current = setTimeout(() => {
      if (isMountedRef.current) {
        onClose();
      }
    }, 50);
  }, [onClose]);

  // ✅ Don't render anything if not visible
  if (!isVisible) {
    return null;
  }

  // ✅ Show permission request screen
  if (!permission) {
    return (
      <Modal
        visible={isVisible}
        animationType='slide'
        presentationStyle='fullScreen'
        onRequestClose={handleClose}
      >
        <View style={styles.container}>
          <Text style={styles.message}>{t('scanner.requestingPermission')}</Text>
        </View>
      </Modal>
    );
  }

  // ✅ Show permission denied screen
  if (!permission.granted) {
    return (
      <Modal
        visible={isVisible}
        animationType='slide'
        presentationStyle='fullScreen'
        onRequestClose={handleClose}
      >
        <View style={styles.container}>
          <View style={styles.permissionContainer}>
            <IconSymbol name='camera' size={48} color={theme.mist} />
            <Text style={styles.permissionTitle}>{t('scanner.cameraRequired')}</Text>
            <Text style={styles.permissionText}>
              {permissionText ?? t('scanner.cameraPermissionText')}
            </Text>
            <TouchableOpacity
              style={styles.permissionButton}
              onPress={requestPermission}
            >
              <Text style={styles.permissionButtonText}>{t('scanner.allowCamera')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.closeButton} onPress={handleClose}>
              <Text style={styles.closeButtonText}>{t('scanner.cancel')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <Modal
      visible={isVisible}
      animationType='slide'
      presentationStyle='fullScreen'
      onRequestClose={handleClose}
    >
      <View style={styles.container}>
        <StatusBar barStyle='light-content' />

        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={handleClose} style={styles.headerButton}>
            <IconSymbol name='xmark' size={24} color={theme.ink} />
          </TouchableOpacity>
          <Text style={styles.title}>{resolvedTitle}</Text>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => setFlashEnabled(!flashEnabled)}
          >
            <IconSymbol
              name={flashEnabled ? 'flashlight.on.fill' : 'flashlight.off.fill'}
              size={24}
              color={theme.ink}
            />
          </TouchableOpacity>
        </View>

        {/* Camera View - ✅ SOLO RENDERIZAR SI ESTÁ ACTIVA */}
        <View style={styles.cameraContainer}>
          {cameraActive ? (
            <CameraView
              style={styles.camera}
              facing='back'
              enableTorch={flashEnabled}
              onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
              barcodeScannerSettings={{
                barcodeTypes: ['qr'],
              }}
            />
          ) : (
            <View style={[styles.camera, styles.cameraPlaceholder]}>
              <Text style={styles.cameraPlaceholderText}>
                {scanned ? t('scanner.processing') : t('scanner.startingCamera')}
              </Text>
            </View>
          )}

          {/* Scanning Frame */}
          <View style={styles.scannerOverlay}>
            <View style={styles.scanFrame}>
              <View style={[styles.corner, styles.topLeft]} />
              <View style={[styles.corner, styles.topRight]} />
              <View style={[styles.corner, styles.bottomLeft]} />
              <View style={[styles.corner, styles.bottomRight]} />
            </View>

            <Text style={styles.scanText}>
              {scanned ? t('scanner.processing') : t('scanner.scanPrompt')}
            </Text>
          </View>
        </View>

        {/* Instructions */}
        <View style={styles.instructions}>
          <Text style={styles.instructionText}>
            {instruction ?? t('scanner.instruction')}
          </Text>
          {scanned && (
            <TouchableOpacity
              style={styles.scanAgainButton}
              onPress={() => {
                setScanned(false);
                isProcessingRef.current = false;
                setCameraActive(true);
              }}
            >
              <Text style={styles.scanAgainText}>{t('scanner.scanAnother')}</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.clear,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 20,
    backgroundColor: theme.well,
  },
  headerButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    color: theme.ink,
    fontSize: 18,
    fontWeight: '600',
  },
  cameraContainer: {
    flex: 1,
    position: 'relative',
  },
  camera: {
    flex: 1,
  },
  cameraPlaceholder: {
    backgroundColor: theme.glass,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cameraPlaceholderText: {
    color: theme.mist,
    fontSize: 16,
  },
  scannerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanFrame: {
    width: 250,
    height: 250,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderColor: theme.edge,
    borderWidth: 3,
  },
  topLeft: {
    top: 0,
    left: 0,
    borderRightWidth: 0,
    borderBottomWidth: 0,
  },
  topRight: {
    top: 0,
    right: 0,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderRightWidth: 0,
    borderTopWidth: 0,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderLeftWidth: 0,
    borderTopWidth: 0,
  },
  scanText: {
    color: theme.ink,
    fontSize: 16,
    textAlign: 'center',
    marginTop: 30,
    backgroundColor: theme.well,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  instructions: {
    padding: 20,
    backgroundColor: theme.well,
    alignItems: 'center',
  },
  instructionText: {
    color: theme.ink,
    fontSize: 14,
    textAlign: 'center',
    opacity: 0.8,
  },
  scanAgainButton: {
    marginTop: 15,
    backgroundColor: theme.glassStrong,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  scanAgainText: {
    color: theme.ink,
    fontWeight: '600',
  },
  permissionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  permissionTitle: {
    color: theme.ink,
    fontSize: 24,
    fontWeight: '600',
    marginTop: 20,
    marginBottom: 10,
  },
  permissionText: {
    color: theme.ink,
    fontSize: 16,
    textAlign: 'center',
    opacity: 0.8,
    marginBottom: 30,
  },
  permissionButton: {
    backgroundColor: theme.glassStrong,
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 25,
    marginBottom: 15,
  },
  permissionButtonText: {
    color: theme.ink,
    fontSize: 16,
    fontWeight: '600',
  },
  closeButton: {
    backgroundColor: 'transparent',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  closeButtonText: {
    color: theme.ink,
    fontSize: 16,
    opacity: 0.7,
  },
  message: {
    color: theme.ink,
    fontSize: 16,
    textAlign: 'center',
    margin: 20,
  },
});
