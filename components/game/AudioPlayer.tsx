import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AudioPlayer as ExpoAudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { useTranslation } from 'react-i18next';
import { Glass } from '@/components/ui/Glass';
import Vinyl from '@/components/ui/Vinyl';
import { theme } from '@/constants/theme';

interface AudioPlayerProps {
  previewUrl: string;
  trackTitle: string;
  artist: string;
  duration?: number; // ms - default 5000 (5 segundos)
  autoPlay?: boolean;
  onAudioFinished?: () => void;
}

export default function AudioPlayer({
  previewUrl,
  trackTitle,
  artist,
  duration = 5000,
  autoPlay = true,
  onAudioFinished,
}: AudioPlayerProps) {
  const { t } = useTranslation();
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState(Math.ceil(duration / 1000));

  const playerRef = useRef<ExpoAudioPlayer | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finishTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasFinishedRef = useRef(false);

  // 🎵 Configurar modo de audio
  useEffect(() => {
    const setupAudio = async () => {
      try {
        await setAudioModeAsync({
          playsInSilentMode: true,
          shouldPlayInBackground: false,
          interruptionMode: 'duckOthers',
          allowsRecording: false,
          shouldRouteThroughEarpiece: false,
        });
      } catch (err) {
        console.error('Error setting audio mode:', err);
      }
    };

    setupAudio();
  }, []);

  // 🎵 Cargar y reproducir audio
  useEffect(() => {
    let isMounted = true;
    hasFinishedRef.current = false;

    const cleanupPlayer = () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (stopTimeoutRef.current) {
        clearTimeout(stopTimeoutRef.current);
        stopTimeoutRef.current = null;
      }
      if (finishTimeoutRef.current) {
        clearTimeout(finishTimeoutRef.current);
        finishTimeoutRef.current = null;
      }
      if (playerRef.current) {
        try {
          playerRef.current.pause();
          playerRef.current.remove();
        } catch {}
        playerRef.current = null;
      }
    };

    const finishOnce = () => {
      if (hasFinishedRef.current) return;
      hasFinishedRef.current = true;
      onAudioFinished?.();
    };

    const loadAndPlay = async () => {
      cleanupPlayer();

      if (!previewUrl) {
        setError(t('audioPlayer.noAudio'));
        finishTimeoutRef.current = setTimeout(() => {
          if (isMounted) finishOnce();
        }, 2000);
        return;
      }

      try {
        setError(null);
        setTimeLeft(Math.ceil(duration / 1000));
        console.log(`🎵 AudioPlayer: Loading ${previewUrl}`);

        const player = createAudioPlayer(previewUrl);
        player.volume = 1.0;

        if (!isMounted) {
          try { player.remove(); } catch {}
          return;
        }

        playerRef.current = player;

        if (autoPlay) {
          player.play();
        }

        setIsPlaying(autoPlay);

        console.log(`✅ AudioPlayer: Playing for ${duration}ms`);

        timerRef.current = setInterval(() => {
          setTimeLeft((prev) => (prev <= 1 ? 0 : prev - 1));
        }, 1000);

        stopTimeoutRef.current = setTimeout(() => {
          if (!isMounted) return;
          console.log(`⏰ AudioPlayer: Duration reached, stopping...`);

          if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
          }

          if (playerRef.current) {
            try { playerRef.current.pause(); } catch {}
          }

          setIsPlaying(false);
          setTimeLeft(0);
          finishOnce();
        }, duration);
      } catch (err) {
        console.error('❌ AudioPlayer error:', err);
        if (isMounted) {
          setError(t('audioPlayer.error'));
          finishTimeoutRef.current = setTimeout(() => {
            if (isMounted) finishOnce();
          }, 2000);
        }
      }
    };

    if (autoPlay) loadAndPlay();

    return () => {
      isMounted = false;
      cleanupPlayer();
    };
  }, [previewUrl]); // Only depends on previewUrl to avoid multiple plays

  return (
    <Glass style={styles.card}>
      <Vinyl size={190} playing={isPlaying} />
      <Text style={styles.title}>{error ?? trackTitle}</Text>
      {!!artist && <Text style={styles.mist}>{artist}</Text>}
      <View style={styles.track}>
        <View style={[styles.fill, { width: isPlaying ? `${(timeLeft / (duration / 1000)) * 100}%` : '0%' }]} />
      </View>
      {isPlaying && (
        <Text style={styles.mist}>
          {timeLeft} {t('audioPlayer.seconds')}
        </Text>
      )}
    </Glass>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 18, marginVertical: 10, alignItems: 'center', gap: 6 },
  title: { color: theme.ink, fontSize: 20, fontWeight: '700', textAlign: 'center' },
  mist: { color: theme.mist, fontSize: 15 },
  track: {
    alignSelf: 'stretch',
    height: 6,
    marginTop: 8,
    borderRadius: 3,
    backgroundColor: theme.well,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: 3, backgroundColor: theme.lamp },
});
