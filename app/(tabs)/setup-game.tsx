import QRScanner from '@/components/game/QRScanner';
import { Glass, GlassButton } from '@/components/ui/Glass';
import { IconSymbol } from '@/components/ui/IconSymbol';
import ScreenTitle from '@/components/ui/ScreenTitle';
import { gameSessionService } from '@/services/GameSessionService';
import { useGameStore } from '@/store/gameStore';
import { roomCodeFromQr } from '@/utils/roomCode';
import { generateRoute } from '@/utils/worldtourUtils';
import type { PlayMode } from '@/types/backstage.types';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AVAILABLE_PLAY_MODES } from '@/constants/playModes';
import { SCORE_TO_WIN } from '@/constants/Points';
import { theme } from '@/constants/theme';

// Géneros disponibles
const AVAILABLE_GENRES = ['POP', 'ROCK', 'LATIN', 'HIP_HOP', 'DISCO', 'EIGHTIES'];

// LATIN engloba toda la música latina (reggaetón, salsa, merengue, bachata, etc.)
const LATIN_GENRES = ['LATIN', 'REGGAETON', 'BACHATA', 'MERENGUE', 'SALSA'] as const;
// "80s" engloba pop y rock de los 80s
const EIGHTIES_GENRES = ['POP', 'ROCK'] as const;
const EIGHTIES_DECADES = ['1980s'] as const;

// Default mix when no genre is selected
const DEFAULT_GENRES = ['POP', 'ROCK', 'LATIN'];

export default function GameSetupScreen() {
  const { players, addPlayer, removePlayer, startGame } = useGameStore();
  const [playerName, setPlayerName] = useState('');
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [playMode, setPlayMode] = useState<PlayMode>(AVAILABLE_PLAY_MODES[0]); // digital=Streaming, physical=Vinilo
  const [roomCode, setRoomCode] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [gmPlayerLocalId, setGmPlayerLocalId] = useState<string | null>(null);
  const [isCreatingSession, setIsCreatingSession] = useState(false);

  React.useEffect(() => {
    if (playMode === 'digital') {
      if (!gmPlayerLocalId && players.length > 0) setGmPlayerLocalId(players[0].id);
      if (gmPlayerLocalId && !players.some((p) => p.id === gmPlayerLocalId)) {
        setGmPlayerLocalId(players[0]?.id || null);
      }
    }
  }, [playMode, players, gmPlayerLocalId]);

  // La pestaña queda montada: cada gira empieza en el primer paso y con su propia sala.
  useFocusEffect(useCallback(() => {
    setStep(1);
    setRoomCode('');
  }, []));

  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const { gameDurationMinutes } = useGameStore();

  const goToStep = (next: 1 | 2 | 3) => {
    setStep(next);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const handleTvScanned = (qrData: string) => {
    setRoomCode(roomCodeFromQr(qrData) ?? '');
    setIsScanning(false);
  };

  const handleAddPlayer = () => {
    if (playerName.trim().length === 0) {
      Alert.alert(t('common.error'), t('setupGame.errors.invalid_name'));
      return;
    }

    try {
      addPlayer(playerName.trim());
      setPlayerName('');
    } catch (error) {
      console.error('❌ Error adding player:', error);
      Alert.alert(t('common.error'), t('setupGame.errors.add_player'));
    }
  };

  const toggleGenre = (genreId: string) => {
    setSelectedGenres((prev) =>
      prev.includes(genreId)
        ? prev.filter((g) => g !== genreId)
        : [...prev, genreId],
    );
  };

  const handleStartGame = async (options?: { forceDefaults?: boolean }) => {
    if (players.length < 2) {
      Alert.alert(t('common.error'), t('setupGame.min_players_warning'));
      return;
    }

    // Defaults: mezcla simple (pop/rock/latino) y sin filtro de décadas en UI
    const forceDefaults = options?.forceDefaults === true;
    const selected = forceDefaults ? DEFAULT_GENRES : (selectedGenres.length > 0 ? selectedGenres : DEFAULT_GENRES);

    const genresSet = new Set<string>();
    for (const g of selected) {
      if (g === 'LATIN') {
        LATIN_GENRES.forEach((x) => genresSet.add(x));
      } else if (g === 'EIGHTIES') {
        EIGHTIES_GENRES.forEach((x) => genresSet.add(x));
      } else {
        genresSet.add(g);
      }
    }
    const genres = Array.from(genresSet);

    const decades =
      !forceDefaults && selected.includes('EIGHTIES')
        ? [...EIGHTIES_DECADES]
        : ['ANY'];
    let backendSessionId: string | null = null;
    const worldTourRoutes = Object.fromEntries(
      players.map((player) => [player.id, generateRoute()]),
    );
    const backendWorldTourRoutes = Object.fromEntries(
      players.map((player, index) => [
        `player_${index + 1}`,
        worldTourRoutes[player.id],
      ]),
    );

    setIsCreatingSession(true);

    try {
      const gmBackendPlayerId =
        playMode === 'digital' && gmPlayerLocalId
          ? `player_${players.findIndex((p) => p.id === gmPlayerLocalId) + 1}`
          : null;

      // 1. Crear sesión en el backend
      const result = await gameSessionService.createSession({
        players: players.map((p) => p.name),
        genres,
        decades,
        difficulty: 'ANY',
        targetScore: SCORE_TO_WIN,
        timeLimit: gameDurationMinutes * 60,
        playMode,
        hypeEnabled: true,
        worldTourRoutes: backendWorldTourRoutes,
        ...(gmBackendPlayerId ? { gmPlayerId: gmBackendPlayerId } : {}),
      });

      if (!result.success || !result.session?.id) {
        throw new Error(t('setupGame.errors.session_create_failed'));
      }
      backendSessionId = result.session.id;

      console.log(`✅ Session created: ${result.session.id}`);

      if (playMode === 'digital') {
        // Streaming: Expo es controlador. La web inicia/controla el juego.
        console.log('📡 Streaming mode: session lista, abriendo controlador');
        router.replace('/game');
        return;
      }

      // 2. Iniciar el juego en el backend
      const started = await gameSessionService.startGame(result.session.id);
      if (!started.success) {
        throw new Error(t('setupGame.errors.session_start_failed'));
      }

      // 3. Iniciar juego local
      await startGame({
        routes: worldTourRoutes,
        playMode,
        backstageInterval: undefined,
      });
      if (!useGameStore.getState().isActive) {
        throw new Error(
          useGameStore.getState().error ||
            t('setupGame.errors.local_start_failed'),
        );
      }

      // 4. Navegar a la pantalla de juego
      router.replace('/game');
    } catch (error: any) {
      console.error('❌ Error creating session:', error);
      if (backendSessionId) {
        await gameSessionService
          .deleteSession(backendSessionId)
          .catch((cleanupError) => {
            console.error(
              '❌ Could not clean up failed session:',
              cleanupError,
            );
          });
      }
      Alert.alert(
        t('setupGame.errors.connection_title'),
        t('setupGame.errors.connection_message'),
      );
    } finally {
      setIsCreatingSession(false);
    }
  };

  const canChooseMode = AVAILABLE_PLAY_MODES.length > 1;
  const isStreaming = playMode === 'digital';
  const canContinue = players.length >= 2;
  const canChooseMusic = !isStreaming || (!!gmPlayerLocalId && !!roomCode.trim());
  const genresLabel =
    selectedGenres.length > 0
      ? selectedGenres.map((genre) => t(`setupGame.genres.${genre}`)).join(', ')
      : t('setupGame.all_genres');

  const goBack = () => {
    if (step === 1) router.navigate('/');
    else goToStep(step === 3 ? 2 : 1);
  };

  const titles = {
    1: t('setupGame.step_players_title'),
    2: t(canChooseMode ? 'setupGame.step_mode_title' : 'setupGame.step_tv_title'),
    3: t('setupGame.step_music_title'),
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps='handled'
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}
      >
        <View style={styles.topRow}>
          <Pressable accessibilityRole='button' onPress={goBack} disabled={isCreatingSession} style={styles.back}>
            <IconSymbol name='chevron.left' size={22} color={theme.mist} />
            <Text style={styles.backText}>{t('common.back')}</Text>
          </Pressable>
          <Text style={styles.mist}>{t('setupGame.step_indicator', { current: step, total: 3 })}</Text>
        </View>

        <ScreenTitle
          title={titles[step]}
          subtitle={step === 2 ? t(canChooseMode ? 'setupGame.playMode.subtitle' : 'setupGame.playMode.digital.description') : step === 3 ? t('setupGame.genre_section_hint') : undefined}
        />

        {step === 1 && (
          <>
            <Glass style={styles.section}>
              <View style={styles.inputRow}>
                <TextInput
                  style={[styles.input, styles.grow]}
                  placeholder={t('setupGame.player_placeholder')}
                  accessibilityLabel={t('setupGame.player_placeholder')}
                  placeholderTextColor={theme.mist}
                  value={playerName}
                  onChangeText={setPlayerName}
                  onSubmitEditing={handleAddPlayer}
                  maxLength={15}
                />
                <GlassButton label={t('setupGame.add_player')} onPress={handleAddPlayer} style={styles.addButton} />
              </View>
              {players.map((player) => (
                <View key={player.id} style={styles.player}>
                  <Text style={styles.playerName}>{player.name}</Text>
                  <Pressable
                    accessibilityRole='button'
                    accessibilityLabel={t('setupGame.remove_player', { player: player.name })}
                    hitSlop={10}
                    onPress={() => removePlayer(player.id)}
                  >
                    <IconSymbol name='xmark' size={20} color={theme.mist} />
                  </Pressable>
                </View>
              ))}
              {!canContinue && <Text style={styles.mist}>{t('setupGame.min_players_warning')}</Text>}
            </Glass>
            <GlassButton primary label={t('setupGame.continue')} disabled={!canContinue} onPress={() => goToStep(2)} />
          </>
        )}

        {step === 2 && (
          <>
            {canChooseMode && AVAILABLE_PLAY_MODES.map((mode) => (
              <GlassButton
                key={mode}
                label={t(`setupGame.playMode.${mode}.name`)}
                hint={t(`setupGame.playMode.${mode}.description`)}
                selected={playMode === mode}
                onPress={() => setPlayMode(mode)}
                style={styles.mode}
              />
            ))}

            {isStreaming && (
              <Glass style={styles.section}>
                <View>
                  <Text style={styles.heading}>{t('setupGame.gm.title')}</Text>
                  <Text style={styles.mist}>{t('setupGame.gm.hint')}</Text>
                </View>
                <View style={styles.options}>
                  {players.map((p) => (
                    <GlassButton
                      key={p.id}
                      label={p.name}
                      selected={gmPlayerLocalId === p.id}
                      onPress={() => setGmPlayerLocalId(p.id)}
                    />
                  ))}
                </View>
                <View>
                  <Text style={styles.heading}>{t('setupGame.room.title')}</Text>
                  <Text style={styles.mist}>{t('setupGame.room.hint')}</Text>
                </View>
                <GlassButton label={t('setupGame.room.scan')} onPress={() => setIsScanning(true)} />
                <TextInput
                  style={[styles.input, styles.code]}
                  accessibilityLabel={t('setupGame.room.title')}
                  value={roomCode}
                  onChangeText={setRoomCode}
                  autoCapitalize='characters'
                  autoCorrect={false}
                />
              </Glass>
            )}

            <GlassButton
              primary
              label={t('setupGame.continue')}
              disabled={!canChooseMusic}
              onPress={() => {
                // Sin código, la partida es en Vinilo y no abre el control de Streaming.
                gameSessionService.setPendingRoomCode(isStreaming ? roomCode : null);
                gameSessionService.setPendingGmToken(null);
                goToStep(3);
              }}
            />
          </>
        )}

        {step === 3 && (
          <>
            <Glass style={styles.options}>
              {AVAILABLE_GENRES.map((genre) => (
                <GlassButton
                  key={genre}
                  label={t(`setupGame.genres.${genre}`)}
                  selected={selectedGenres.includes(genre)}
                  onPress={() => toggleGenre(genre)}
                  style={styles.genre}
                />
              ))}
            </Glass>
            <View>
              <Text style={styles.heading}>{genresLabel}</Text>
              <Text style={styles.mist}>
                {canChooseMode
                  ? t('setupGame.summary', { count: players.length, mode: t(`setupGame.playMode.${playMode}.name`) })
                  : t('setupGame.summary_players', { count: players.length })}
              </Text>
            </View>
            <GlassButton
              primary
              label={isCreatingSession ? t('setupGame.connecting') : t('setupGame.start_game')}
              disabled={!canContinue || isCreatingSession}
              onPress={() => void handleStartGame()}
            />
          </>
        )}
      </ScrollView>
      <QRScanner
        isVisible={isScanning}
        title={t('setupGame.room.scan')}
        instruction={t('setupGame.room.scanInstruction')}
        permissionText={t('setupGame.room.cameraPermission')}
        invalidText={t('setupGame.room.invalidQr')}
        isValid={(qrData) => !!roomCodeFromQr(qrData)}
        onScanSuccess={handleTvScanned}
        onClose={() => setIsScanning(false)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 60, gap: 16 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { flexDirection: 'row', alignItems: 'center', minHeight: 44, marginLeft: -6 },
  backText: { color: theme.mist, fontSize: 16 },
  section: { gap: 14 },
  heading: { color: theme.ink, fontSize: 18, fontWeight: '700' },
  mist: { color: theme.mist, fontSize: 14, lineHeight: 20 },
  inputRow: { flexDirection: 'row', gap: 10 },
  grow: { flex: 1, minWidth: 0 },
  input: {
    minHeight: 50,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: theme.edge,
    backgroundColor: theme.well,
    color: theme.ink,
    fontSize: 16,
    paddingHorizontal: 16,
  },
  code: { fontSize: 24, fontWeight: '700', textAlign: 'center' },
  addButton: { flexGrow: 0 },
  player: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 17,
    backgroundColor: theme.glass,
  },
  playerName: { color: theme.ink, fontSize: 16, fontWeight: '600' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  mode: { paddingVertical: 18 },
  genre: { flexBasis: '45%' },
});
