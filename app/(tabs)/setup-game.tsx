// app/(tabs)/setup-game.tsx - HITBACK Game Setup V2
// ✅ Selección de géneros y décadas
// ✅ Crea sesión en el backend
// ✅ Sin QR - control desde la app

import { IconSymbol } from '@/components/ui/IconSymbol';
import { gameSessionService } from '@/services/GameSessionService';
import { useGameStore } from '@/store/gameStore';
import { generateRoute } from '@/utils/worldtourUtils';
import type { PlayMode } from '@/types/backstage.types';
import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Alert,
  FlatList,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';

import { SCORE_TO_WIN } from '@/constants/Points';

// 🎵 Géneros disponibles (simplificado)
const AVAILABLE_GENRES = [
  { id: 'POP', icon: 'mic' },
  { id: 'ROCK', icon: 'music-note' },
  { id: 'LATIN', icon: 'public' },
  { id: 'HIP_HOP', icon: 'headphones' },
  { id: 'DISCO', icon: 'nightlife' },
  { id: 'EIGHTIES', icon: 'auto-awesome' },
] as const;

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
  const [playMode, setPlayMode] = useState<PlayMode>('digital'); // digital=Streaming, physical=Vinilo
  const [roomCode, setRoomCode] = useState('');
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
  const { t } = useTranslation();
  const scrollRef = useRef<ScrollView>(null);

  const { gameDurationMinutes } = useGameStore();

  const goToStep = (next: 1 | 2 | 3) => {
    setStep(next);
    (scrollRef.current as any)?.scrollTo({ y: 0, animated: true });
  };

  const handleAddPlayer = () => {
    if (playerName.trim().length === 0) {
      Alert.alert(t('common.error'), t('setupGame.errors.invalid_name'));
      return;
    }

    try {
      addPlayer(playerName.trim());
      setPlayerName('');
    } catch (error: any) {
      Alert.alert(
        t('common.error'),
        t('setupGame.errors.add_player', { details: error.message }),
      );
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
        t('setupGame.errors.connection_message', { details: error.message }),
      );
    } finally {
      setIsCreatingSession(false);
    }
  };

  const renderPlayer = ({
    item: player,
    index,
  }: {
    item: any;
    index: number;
  }) => (
    <View style={styles.playerItem}>
      <View style={styles.playerNumber}>
        <Text style={styles.playerNumberText}>{index + 1}</Text>
      </View>

      <Text style={styles.playerName}>{player.name}</Text>

      <TouchableOpacity
        style={styles.removeButton}
        onPress={() => removePlayer(player.id)}
        activeOpacity={0.7}
      >
        <IconSymbol name='trash' size={18} color='#EF4444' />
      </TouchableOpacity>
    </View>
  );

  const renderGenreItem = ({
    item,
  }: {
    item: { id: string; icon: string };
  }) => {
    const isSelected = selectedGenres.includes(item.id);
    return (
      <TouchableOpacity
        style={[styles.filterItem, isSelected && styles.filterItemSelected]}
        onPress={() => toggleGenre(item.id)}
        activeOpacity={0.7}
      >
        <View style={[styles.filterIconWrap, isSelected && styles.filterIconWrapSelected]}>
          <IconSymbol
            name={item.icon}
            size={20}
            color={isSelected ? '#C4B5FD' : '#94A3B8'}
          />
        </View>
        <Text
          style={[styles.filterLabel, isSelected && styles.filterLabelSelected]}
        >
          {t(`setupGame.genres.${item.id}`)}
        </Text>
      </TouchableOpacity>
    );
  };

  // Décadas removidas de la UI: se usa ANY por defecto (o 1980s si eligen "80s").

  const canStart = (playMode === 'digital'
    ? (players.length >= 2 && !!gmPlayerLocalId)
    : (players.length >= 2)) && !isCreatingSession;
  const selectedGenresLabel =
    selectedGenres.length > 0
      ? selectedGenres.map((genre) => t(`setupGame.genres.${genre}`)).join(', ')
      : t('setupGame.all_genres');

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: '#0F172A' }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
    <ScrollView style={styles.container} ref={scrollRef as any} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 120 }}>
      <StatusBar barStyle='light-content' />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()} activeOpacity={0.8}>
          <IconSymbol name="chevron-left" size={20} color="#F8FAFC" />
          <Text style={styles.backButtonText}>{t('common.back', { defaultValue: 'Volver' })}</Text>
        </TouchableOpacity>
        <Text style={styles.title}>🎵 HITBACK</Text>
        <Text style={styles.subtitle}>{t('setupGame.config_game')}</Text>
      </View>

      {/* Step indicator */}
      <View style={styles.stepper}>
        <Text style={styles.stepperText}>
          {t('setupGame.step_indicator', { current: step, total: 3 })}
        </Text>
        <View style={styles.stepperBars}>
          <View style={[styles.stepperBar, step >= 1 && styles.stepperBarActive]} />
          <View style={[styles.stepperBar, step >= 2 && styles.stepperBarActive]} />
          <View style={[styles.stepperBar, step >= 3 && styles.stepperBarActive]} />
        </View>
        <Text style={styles.stepperLabel}>
          {step === 1
            ? t('setupGame.step_players_title')
            : step === 2
              ? 'Modo de juego'
              : `${t('setupGame.step_music_title')} (${t('setupGame.step_music_optional')})`}
        </Text>
      </View>

      {step === 1 && (
        <>
          {/* Players Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <IconSymbol name='person.3' size={20} color='#10B981' />
              <Text style={styles.sectionTitle}>
                {t('setupGame.players_count')} ({players.length}/8)
              </Text>
            </View>

            <View style={styles.addPlayerContainer}>
              <TextInput
                style={styles.playerInput}
                placeholder={t('setupGame.player_placeholder')}
                placeholderTextColor='#64748B'
                value={playerName}
                onChangeText={setPlayerName}
                onSubmitEditing={handleAddPlayer}
                maxLength={15}
              />
              <TouchableOpacity
                style={styles.addPlayerButton}
                onPress={handleAddPlayer}
                activeOpacity={0.8}
              >
                <IconSymbol name='plus' size={20} color='#FFFFFF' />
              </TouchableOpacity>
            </View>

            <FlatList
              data={players}
              keyExtractor={(item) => item.id}
              renderItem={renderPlayer}
              style={styles.playersList}
              scrollEnabled={false}
              showsVerticalScrollIndicator={false}
            />

            {players.length === 0 && (
              <View style={styles.emptyPlayersContainer}>
                <IconSymbol name='person.3' size={48} color='#475569' />
                <Text style={styles.emptyPlayersText}>
                  {t('setupGame.empty_players')}
                </Text>
              </View>
            )}
          </View>

          {/* Cómo se gana */}
          <View style={styles.goalCard}>
            <LinearGradient
              colors={['rgba(99,102,241,0.28)', 'rgba(236,72,153,0.18)', 'rgba(15,23,42,0.0)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.goalCardGlow}
            />
            <View style={styles.goalCardHeader}>
              <View style={styles.goalCardBadge}>
                <Text style={styles.goalCardBadgeText}>WORLD TOUR</Text>
              </View>
              <Text style={styles.goalCardTitle}>{t('setupGame.tour_goal_title')}</Text>
              <Text style={styles.goalCardSubtitle}>{t('setupGame.tour_goal_subtitle')}</Text>
            </View>

            <View style={styles.goalRowItem}>
              <View style={[styles.goalIconWrap, { backgroundColor: 'rgba(52,211,153,0.16)' }]}>
                <Text style={styles.goalIcon}>🎯</Text>
              </View>
              <Text style={styles.goalCardLine}>{t('setupGame.tour_goal_1')}</Text>
            </View>

            <View style={styles.goalRowItem}>
              <View style={[styles.goalIconWrap, { backgroundColor: 'rgba(251,191,36,0.16)' }]}>
                <Text style={styles.goalIcon}>🏁</Text>
              </View>
              <Text style={styles.goalCardLine}>{t('setupGame.tour_goal_2')}</Text>
            </View>

            <View style={styles.goalRowItem}>
              <View style={[styles.goalIconWrap, { backgroundColor: 'rgba(249,115,22,0.16)' }]}>
                <Text style={styles.goalIcon}>🔥</Text>
              </View>
              <Text style={styles.goalCardLine}>{t('setupGame.tour_goal_3')}</Text>
            </View>
          </View>

          {/* Step 1 actions */}
          <View style={styles.startGameContainer}>
            <TouchableOpacity
              style={[styles.startGameButton, !canStart && styles.disabledStartButton]}
              onPress={() => goToStep(2)}
              disabled={!canStart}
              activeOpacity={0.9}
            >
              <Text style={styles.startGameText}>{t('setupGame.continue')}</Text>
              <IconSymbol name='chevron.right' size={22} color='#FFFFFF' />
            </TouchableOpacity>


            {players.length < 2 && (
              <Text style={styles.minPlayersText}>
                {t('setupGame.min_players_warning')}
              </Text>
            )}
          </View>
        </>
      )}

      {step === 2 && (
        <>
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <IconSymbol name='sparkles' size={20} color='#8B5CF6' />
              <Text style={styles.sectionTitle}>Modo de juego</Text>
            </View>
            <Text style={styles.sectionSubtitle}>Elige cómo van a jugar esta partida.</Text>

            <TouchableOpacity
              style={[styles.modeCard, playMode === 'physical' && styles.modeCardSelected]}
              onPress={() => setPlayMode('physical')}
              activeOpacity={0.85}
            >
              <Text style={styles.modeEmoji}>📻</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.modeTitle}>Vinilo</Text>
                <Text style={styles.modeDesc}>Como siempre: un solo dispositivo, el GM controla todo.</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.modeCard, playMode === 'digital' && styles.modeCardSelected]}
              onPress={() => setPlayMode('digital')}
              activeOpacity={0.85}
            >
              <Text style={styles.modeEmoji}>📡</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.modeTitle}>Streaming (Multiplayer)</Text>
                <Text style={styles.modeDesc}>GM en Expo + jugadores/display en la web con código de sala.</Text>
              </View>
            </TouchableOpacity>

            {playMode === 'digital' && (
              <View style={{ marginTop: 14, padding: 14, borderRadius: 12, backgroundColor:'rgba(15,23,42,0.55)', borderWidth:1, borderColor:'#8B5CF6' }}>
                <Text style={{ color:'#F8FAFC', fontWeight:'800', marginBottom:6 }}>¿Quién es el GM? (también juega)</Text>
                <Text style={{ color:'#94A3B8', fontSize:12, marginBottom:10 }}>Selecciona el jugador que controlará la partida desde Expo. También participará como jugador.</Text>
                <View style={{ gap: 8, marginBottom: 12 }}>
                  {players.map((p) => {
                    const selected = gmPlayerLocalId === p.id;
                    return (
                      <TouchableOpacity
                        key={p.id}
                        style={{ paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: selected ? '#A78BFA' : '#334155', backgroundColor: selected ? '#312E81' : '#0F172A' }}
                        onPress={() => setGmPlayerLocalId(p.id)}
                      >
                        <Text style={{ color:'#fff', fontWeight: selected ? '800' : '600' }}>{p.name}{selected ? ' · GM' : ''}</Text>
                      </TouchableOpacity>
                    );
                  })}
                  {players.length === 0 && <Text style={{ color:'#94A3B8' }}>Agrega jugadores en el paso anterior.</Text>}
                </View>

                <Text style={{ color:'#F8FAFC', fontWeight:'800', marginBottom:6 }}>Conectar a sala (Streaming)</Text>
                <Text style={{ color:'#94A3B8', fontSize:12, marginBottom:10 }}>La web te da el código. Pégalo aquí para conectar el GM.</Text>
                <TextInput
                  style={styles.playerInput}
                  placeholder="CÓDIGO DE SALA"
                  placeholderTextColor="#64748B"
                  value={roomCode}
                  onChangeText={setRoomCode}
                  autoCapitalize="characters"
                />
              </View>
            )}
          </View>

          <View style={styles.startGameContainer}>
            <TouchableOpacity
              style={[styles.startGameButton, !canStart && styles.disabledStartButton]}
              onPress={() => { gameSessionService.setPendingRoomCode(roomCode); gameSessionService.setPendingGmToken(null); goToStep(3); }}
              disabled={!canStart || (playMode === 'digital' && !roomCode.trim())}
              activeOpacity={0.9}
            >
              <Text style={styles.startGameText}>{t('setupGame.continue')}</Text>
              <IconSymbol name='chevron.right' size={22} color='#FFFFFF' />
            </TouchableOpacity>

            <TouchableOpacity style={styles.secondaryActionButton} onPress={() => goToStep(1)} activeOpacity={0.8}>
              <Text style={styles.secondaryActionTextMuted}>← {t('setupGame.back')}</Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      {step === 3 && (
        <>
          {/* 🎵 Genres Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <IconSymbol name='music.note.list' size={20} color='#8B5CF6' />
              <Text style={styles.sectionTitle}>
                {t('setupGame.genre_section_title')}{' '}
                {selectedGenres.length > 0 && `(${selectedGenres.length})`}
              </Text>
            </View>

            <Text style={styles.sectionSubtitle}>
              {t('setupGame.genre_section_hint')}
            </Text>

            <FlatList
              data={AVAILABLE_GENRES}
              keyExtractor={(item) => item.id}
              renderItem={renderGenreItem}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterList}
            />
          </View>

          <View style={styles.filtersSummary}>
            <Text style={styles.filtersSummaryTitle}>{t('setupGame.selection_title')}</Text>
            <Text style={styles.filtersSummaryText}>{selectedGenresLabel}</Text>
          </View>

          <View style={styles.filtersSummary}>
            <Text style={styles.filtersSummaryTitle}>Modo</Text>
            <Text style={styles.filtersSummaryText}>{playMode === 'digital' ? '📡 Streaming (Multiplayer)' : '📻 Vinilo'}</Text>
          </View>

          <View style={styles.startGameContainer}>
            <TouchableOpacity
              style={[
                styles.startGameButton,
                (players.length < 2 || isCreatingSession) && styles.disabledStartButton,
              ]}
              onPress={() => handleStartGame()}
              disabled={players.length < 2 || isCreatingSession}
              activeOpacity={0.9}
            >
              {isCreatingSession ? (
                <>
                  <ActivityIndicator size='small' color='#FFFFFF' />
                  <Text style={styles.startGameText}>{t('setupGame.connecting')}</Text>
                </>
              ) : (
                <>
                  <IconSymbol name='play.circle.fill' size={28} color='#FFFFFF' />
                  <Text style={styles.startGameText}>{t('setupGame.start_game')}</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryActionButton}
              onPress={() => goToStep(2)}
              disabled={isCreatingSession}
              activeOpacity={0.8}
            >
              <Text style={styles.secondaryActionTextMuted}>← {t('setupGame.back')}</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },

  header: {
    alignItems: 'center',
    paddingTop: 60,
    paddingBottom: 24,
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
    paddingHorizontal: 24,
  },
  backButton: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(30, 41, 59, 0.9)',
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 14,
  },
  backButtonText: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '700',
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    color: '#F8FAFC',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#64748B',
    fontWeight: '500',
  },

  // Stepper
  stepper: {
    paddingHorizontal: 24,
    paddingBottom: 8,
  },
  stepperText: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center',
    letterSpacing: 0.4,
  },
  stepperBars: {
    flexDirection: 'row',
    gap: 8,
  },
  stepperBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  stepperBarActive: {
    backgroundColor: '#3B82F6',
  },
  stepperLabel: {
    marginTop: 10,
    fontSize: 13,
    color: '#CBD5E1',
    fontWeight: '600',
    textAlign: 'center',
  },

  section: {
    margin: 20,
    marginBottom: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F8FAFC',
    marginLeft: 8,
    letterSpacing: 0.5,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#94A3B8',
    marginBottom: 16,
  },
  modeCard: { flexDirection:'row', gap:12, alignItems:'center', padding:14, borderRadius:12, borderWidth:1, borderColor:'rgba(255,255,255,0.12)', backgroundColor:'rgba(255,255,255,0.04)', marginBottom:10 },
  modeCardSelected: { borderColor:'#8B5CF6', backgroundColor:'rgba(139,92,246,0.18)' },
  modeEmoji: { fontSize:28 },
  modeTitle: { color:'#F8FAFC', fontSize:16, fontWeight:'800' },
  modeDesc: { color:'#94A3B8', fontSize:13, marginTop:2 },

  // Player input
  addPlayerContainer: {
    flexDirection: 'row',
    marginBottom: 16,
    gap: 12,
  },
  playerInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    color: '#F8FAFC',
  },
  addPlayerButton: {
    backgroundColor: '#10B981',
    paddingHorizontal: 16,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 48,
  },
  playersList: {
    maxHeight: 300,
  },

  playerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  playerNumber: {
    width: 32,
    height: 32,
    backgroundColor: '#3B82F6',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  playerNumberText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  playerName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F8FAFC',
    flex: 1,
  },
  removeButton: {
    padding: 8,
    marginLeft: 8,
  },

  emptyPlayersContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyPlayersText: {
    fontSize: 16,
    color: '#64748B',
    marginTop: 12,
    fontWeight: '500',
  },

  // Filter items (genres/decades)
  filterList: {
    paddingVertical: 8,
  },
  filterItem: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    marginRight: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
    minWidth: 80,
  },
  filterItemSelected: {
    backgroundColor: 'rgba(139, 92, 246, 0.18)',
    borderColor: '#8B5CF6',
  },
  filterIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(148, 163, 184, 0.10)',
    marginBottom: 8,
  },
  filterIconWrapSelected: {
    backgroundColor: 'rgba(139, 92, 246, 0.22)',
  },
  filterDecadeText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#94A3B8',
  },
  filterDecadeTextSelected: {
    color: '#C4B5FD',
  },
  filterLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
  },
  filterLabelSelected: {
    color: '#E9D5FF',
  },

  playModeFixedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(236, 72, 153, 0.14)',
    borderRadius: 14,
    padding: 16,
    borderWidth: 2,
    borderColor: '#EC4899',
  },
  playModeFixedTextWrap: {
    flex: 1,
  },
  playModeIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(236, 72, 153, 0.18)',
  },
  playModeNameSelected: {
    fontSize: 15,
    fontWeight: '800',
    color: '#F9A8D4',
    marginBottom: 6,
  },
  playModeDescription: {
    fontSize: 12,
    color: '#94A3B8',
    lineHeight: 17,
  },

  // Tour goal
  goalCard: {
    marginHorizontal: 20,
    marginTop: 8,
    marginBottom: 4,
    backgroundColor: '#111B31',
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(129, 140, 248, 0.28)',
    overflow: 'hidden',
  },
  goalCardGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 120,
  },
  goalCardHeader: {
    marginBottom: 14,
  },
  goalCardBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(244,114,182,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(244,114,182,0.35)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 10,
  },
  goalCardBadgeText: {
    color: '#F9A8D4',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  goalCardTitle: { fontSize: 22, fontWeight: '900', color: '#F8FAFC', marginBottom: 4 },
  goalCardSubtitle: { fontSize: 13, color: '#94A3B8', lineHeight: 18 },
  goalRowItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 10,
  },
  goalIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalIcon: { fontSize: 18 },
  goalCardLine: { flex: 1, fontSize: 13, color: '#E2E8F0', lineHeight: 19, paddingTop: 2 },

  // Filters summary
  filtersSummary: {
    marginHorizontal: 20,
    marginBottom: 8,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.2)',
  },
  filtersSummaryTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#3B82F6',
    marginBottom: 4,
  },
  filtersSummaryText: {
    fontSize: 14,
    color: '#CBD5E1',
  },

  // Actions
  startGameContainer: {
    padding: 24,
    alignItems: 'center',
    marginBottom: 100, // Space for tab bar
  },
  startGameButton: {
    backgroundColor: '#3B82F6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 16,
    width: '100%',
    marginBottom: 12,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
    gap: 12,
  },
  disabledStartButton: {
    backgroundColor: '#475569',
    opacity: 0.6,
    shadowOpacity: 0,
    elevation: 0,
  },
  startGameText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  minPlayersText: {
    fontSize: 14,
    color: '#EF4444',
    textAlign: 'center',
    fontWeight: '500',
    marginTop: 4,
  },
  secondaryActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 8,
  },
  disabledSecondaryButton: {
    opacity: 0.4,
  },
  secondaryActionText: {
    color: '#A78BFA',
    fontSize: 14,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  secondaryActionTextMuted: {
    color: '#94A3B8',
    fontSize: 14,
    fontWeight: '600',
  },
});
