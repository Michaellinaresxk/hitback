// app/(tabs)/setup-game.tsx - HITBACK Game Setup V2
// ✅ Selección de géneros y décadas
// ✅ Crea sesión en el backend
// ✅ Sin QR - control desde la app

import { IconSymbol } from '@/components/ui/IconSymbol';
import { GAME_DURATION } from '@/constants/Game';
import { gameSessionService } from '@/services/GameSessionService';
import { useGameStore } from '@/store/gameStore';
import { generateRoute } from '@/utils/worldtourUtils';
import type { PlayMode } from '@/types/backstage.types';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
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
} from 'react-native';

import { SCORE_TO_WIN } from '@/constants/Points';

// 🎵 Géneros disponibles
const AVAILABLE_GENRES = [
  { id: 'ROCK', icon: 'music-note' },
  { id: 'METAL', icon: 'bolt' },
  { id: 'POP', icon: 'mic' },
  { id: 'LATIN', icon: 'public' },
  { id: 'BACHATA', icon: 'favorite' },
  { id: 'REGGAETON', icon: 'local-fire-department' },
  { id: 'MERENGUE', icon: 'celebration' },
  { id: 'HIP_HOP', icon: 'headphones' },
  { id: 'ELECTRONIC', icon: 'graphic-eq' },
  { id: 'R&B', icon: 'piano' },
  { id: 'COUNTRY', icon: 'landscape' },
  { id: 'JAZZ', icon: 'nightlife' },
] as const;

const LATIN_SUBGENRES = ['BACHATA', 'REGGAETON', 'MERENGUE'] as const;

// 📅 Décadas disponibles
const AVAILABLE_DECADES = [
  { id: '1970s', label: '70s' },
  { id: '1980s', label: '80s' },
  { id: '1990s', label: '90s' },
  { id: '2000s', label: '2000s' },
  { id: '2010s', label: '2010s' },
  { id: '2020s', label: '2020s' },
] as const;

export default function GameSetupScreen() {
  const { players, addPlayer, removePlayer, startGame } = useGameStore();
  const [playerName, setPlayerName] = useState('');
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [selectedDecades, setSelectedDecades] = useState<string[]>([]);
  // MVP: solo modo digital (Streaming). Se mantiene el tipo/contrato por compatibilidad.
  const playMode: PlayMode = 'digital';
  const [isCreatingSession, setIsCreatingSession] = useState(false);
  const { t } = useTranslation();

  const { gameDurationMinutes } = useGameStore();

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
    setSelectedGenres((prev) => {
      const has = prev.includes(genreId);

      if (genreId === 'LATIN') {
        const allLatin = ['LATIN', ...LATIN_SUBGENRES];
        const isFullySelected = allLatin.every((g) => prev.includes(g));
        if (isFullySelected) return prev.filter((g) => !allLatin.includes(g as any));
        const next = new Set(prev);
        allLatin.forEach((g) => next.add(g));
        return Array.from(next);
      }

      if ((LATIN_SUBGENRES as readonly string[]).includes(genreId)) {
        let next = has ? prev.filter((g) => g !== genreId) : [...prev, genreId];
        const allSubsSelected = LATIN_SUBGENRES.every((g) => next.includes(g));
        const hasLatin = next.includes('LATIN');
        if (allSubsSelected && !hasLatin) next = [...next, 'LATIN'];
        if (!allSubsSelected && hasLatin) next = next.filter((g) => g !== 'LATIN');
        return next;
      }

      return has ? prev.filter((g) => g !== genreId) : [...prev, genreId];
    });
  };

  const toggleDecade = (decadeId: string) => {
    setSelectedDecades((prev) =>
      prev.includes(decadeId)
        ? prev.filter((d) => d !== decadeId)
        : [...prev, decadeId],
    );
  };

  const handleStartGame = async () => {
    if (players.length < 2) {
      Alert.alert(t('common.error'), t('setupGame.min_players_warning'));
      return;
    }

    // Si no seleccionaron nada, usar ANY
    const genres = selectedGenres.length > 0 ? selectedGenres : ['ANY'];
    const decades = selectedDecades.length > 0 ? selectedDecades : ['ANY'];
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
      // 1. Crear sesión en el backend
      const result = await gameSessionService.createSession({
        players: players.map((p) => p.name),
        genres,
        decades,
        difficulty: 'ANY',
        targetScore: SCORE_TO_WIN,
        timeLimit: gameDurationMinutes * 60,
        playMode,
        worldTourRoutes: backendWorldTourRoutes,
      });

      if (!result.success || !result.session?.id) {
        throw new Error(t('setupGame.errors.session_create_failed'));
      }
      backendSessionId = result.session.id;

      console.log(`✅ Session created: ${result.session.id}`);

      // 2. Iniciar el juego en el backend
      const started = await gameSessionService.startGame(result.session.id);
      if (!started.success) {
        throw new Error(t('setupGame.errors.session_start_failed'));
      }

      // 3. Iniciar juego local
      await startGame({
        routes: worldTourRoutes,
        playMode,
        backstageInterval:
          playMode === 'digital'
            ? result.session.config.backstageInterval ?? 3
            : undefined,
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

  const renderDecadeItem = ({
    item,
  }: {
    item: { id: string; label: string };
  }) => {
    const isSelected = selectedDecades.includes(item.id);
    return (
      <TouchableOpacity
        style={[styles.filterItem, isSelected && styles.filterItemSelected]}
        onPress={() => toggleDecade(item.id)}
        activeOpacity={0.7}
      >
        <View style={[styles.filterIconWrap, isSelected && styles.filterIconWrapSelected]}>
          <Text style={[styles.filterDecadeText, isSelected && styles.filterDecadeTextSelected]}>
            {item.label.replace('s', '')}
          </Text>
        </View>
        <Text
          style={[styles.filterLabel, isSelected && styles.filterLabelSelected]}
        >
          {item.label}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <ScrollView style={styles.container}>
      <StatusBar barStyle='light-content' />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>🎵 HITBACK</Text>
        <Text style={styles.subtitle}>{t('setupGame.config_game')}</Text>
      </View>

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

      {/* Play Mode (MVP: digital only) */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <IconSymbol name='gamecontroller' size={20} color='#EC4899' />
          <Text style={styles.sectionTitle}>
            {t('setupGame.playMode.title')}
          </Text>
        </View>
        <View style={styles.playModeFixedCard}>
          <View style={styles.playModeIconWrap}>
            <IconSymbol name='wifi' size={24} color='#F9A8D4' />
          </View>
          <View style={styles.playModeFixedTextWrap}>
            <Text style={styles.playModeNameSelected}>
              {t('setupGame.playMode.digital.name')}
            </Text>
            <Text style={styles.playModeDescription}>
              {t('setupGame.playMode.digital.description')}
            </Text>
          </View>
        </View>
      </View>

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

      {/* 📅 Decades Section */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <IconSymbol name='calendar' size={20} color='#F59E0B' />
          <Text style={styles.sectionTitle}>
            {t('setupGame.decade_section_title')}{' '}
            {selectedDecades.length > 0 && `(${selectedDecades.length})`}
          </Text>
        </View>

        <Text style={styles.sectionSubtitle}>
          {t('setupGame.decade_section_hint')}
        </Text>

        <FlatList
          data={AVAILABLE_DECADES}
          keyExtractor={(item) => item.id}
          renderItem={renderDecadeItem}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterList}
        />
      </View>

      {/* Selected Filters Summary */}
      {(selectedGenres.length > 0 || selectedDecades.length > 0) && (
        <View style={styles.filtersSummary}>
          <Text style={styles.filtersSummaryTitle}>
            {t('setupGame.selection_title')}
          </Text>
          <Text style={styles.filtersSummaryText}>
            {selectedGenres.length > 0
              ? selectedGenres
                  .map((genre) => t(`setupGame.genres.${genre}`))
                  .join(', ')
              : t('setupGame.all_genres')}
            {' • '}
            {selectedDecades.length > 0
              ? selectedDecades.join(', ')
              : t('setupGame.all_decades')}
          </Text>
        </View>
      )}

      {/* Simple Rules */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <IconSymbol name='info.circle' size={20} color='#F59E0B' />
          <Text style={styles.sectionTitle}>{t('setupGame.how_to_play')}</Text>
        </View>

        <View style={styles.rulesContainer}>
          <Text style={styles.ruleText}>
            • {t('setupGame.current_rules.next_song')}
          </Text>
          <Text style={styles.ruleText}>
            • {t('setupGame.current_rules.listen_and_bet')}
          </Text>
          <Text style={styles.ruleText}>
            • {t('setupGame.current_rules.game_master_selects')}
          </Text>
          <Text style={styles.ruleText}>
            • {t('setupGame.current_rules.winning_score', { score: SCORE_TO_WIN })}
          </Text>
        </View>
      </View>

      {/* Start Game Button */}
      <View style={styles.startGameContainer}>
        <TouchableOpacity
          style={[
            styles.startGameButton,
            (players.length < 2 || isCreatingSession) &&
              styles.disabledStartButton,
          ]}
          onPress={handleStartGame}
          disabled={players.length < 2 || isCreatingSession}
          activeOpacity={0.9}
        >
          {isCreatingSession ? (
            <>
              <ActivityIndicator size='small' color='#FFFFFF' />
              <Text style={styles.startGameText}>
                {t('setupGame.connecting')}
              </Text>
            </>
          ) : (
            <>
              <IconSymbol name='play.circle.fill' size={28} color='#FFFFFF' />
              <Text style={styles.startGameText}>
                {t('setupGame.start_game')}
              </Text>
            </>
          )}
        </TouchableOpacity>

        {players.length < 2 && (
          <Text style={styles.minPlayersText}>
            {t('setupGame.min_players_warning')}
          </Text>
        )}
      </View>
    </ScrollView>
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
    paddingBottom: 40,
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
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
  playModeName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#CBD5E1',
    marginBottom: 6,
    textAlign: 'center',
  },
  playModeNameSelected: {
    color: '#F9A8D4',
  },
  playModeDescription: {
    fontSize: 12,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 17,
  },
  playModeRequired: {
    marginTop: 12,
    fontSize: 12,
    color: '#F59E0B',
    textAlign: 'center',
  },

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

  // Rules
  rulesContainer: {
    backgroundColor: 'rgba(245, 158, 11, 0.05)',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.2)',
  },
  ruleText: {
    fontSize: 14,
    color: '#CBD5E1',
    lineHeight: 22,
    marginBottom: 8,
  },

  // Start game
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
    marginBottom: 16,
  },
  testConnectionButton: {
    backgroundColor: 'rgba(139, 92, 246, 0.2)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.3)',
  },
  testConnectionText: {
    color: '#A78BFA',
    fontSize: 14,
    fontWeight: '600',
  },
});
