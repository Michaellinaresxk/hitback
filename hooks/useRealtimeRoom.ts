import { useEffect, useState, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { getRealtimeSocket, joinRealtimeRoom, requestRealtime } from '@/services/realtime/realtimeClient';
import { gameSessionService } from '@/services/GameSessionService';
import type { BoardTile } from '@/types/worldTour.types';

type Presence = {
  gm: { connected: boolean };
  displays: { connectedCount: number };
  players: Array<{ playerId: string; name: string; connected: boolean }>;
};

export function useRealtimeRoom(enabled: boolean) {
  const { i18n } = useTranslation();
  // La tele habla el idioma elegido en Configuración.
  const language = i18n.language;
  const languageRef = useRef(language);
  const [connected, setConnected] = useState(false);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [presence, setPresence] = useState<Presence | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [publicState, setPublicState] = useState<any>(null);
  const [lastAnswer, setLastAnswer] = useState<any>(null);
  const lastRoundRef = useRef<any>(null);
  const lastSessionRef = useRef<any>(null);
  const lastJoinRef = useRef<any>(null);

  const applyState = useCallback((st: any) => {
    if (!st) return;
    const rn = st?.currentRound?.roundNumber ?? null;
    const sid = st?.sessionId || null;
    if (sid && lastSessionRef.current && sid !== lastSessionRef.current) {
      setLastAnswer(null);
      lastRoundRef.current = null;
    }
    if (rn !== null && rn !== lastRoundRef.current) {
      setLastAnswer(null);
      lastRoundRef.current = rn;
    }
    if (sid) lastSessionRef.current = sid;
    setPublicState(st);
    if (st?.roomCode) setRoomCode(st.roomCode);
  }, []);

  const connect = useCallback(async (opts?: { sessionId?: string; roomCode?: string; token?: string }) => {
    const sessionId = opts?.sessionId || gameSessionService.getCurrentSessionId() || undefined;
    const token = opts?.token || gameSessionService.getCurrentSessionToken() || undefined;
    const roomCodeInput = opts?.roomCode || undefined;
    if (!sessionId && !roomCodeInput) {
      setError('Falta código de sala');
      return;
    }
    console.log('[realtime] connecting', { sessionId, roomCodeInput, hasToken: !!token });
    lastJoinRef.current = { sessionId, roomCode: roomCodeInput, token };

    const socket = getRealtimeSocket();
    const onConnect = () => {
      console.log('[realtime] socket connected');
      setConnected(true);
      // Rejoin on reconnect so we keep receiving room state.
      const j = lastJoinRef.current;
      if (j?.sessionId || j?.roomCode) {
        socket.emit('room:rejoin', { sessionId: j.sessionId, roomCode: j.roomCode, role: 'gm', token: j.token, language: languageRef.current }, (ack: any) => {
          console.log('[realtime] rejoin ack', ack?.success, ack?.error?.message);
          if (ack?.success) {
            if (ack.roomCode) setRoomCode(ack.roomCode);
            if (ack.state) applyState(ack.state);
            setError(null);
          }
        });
      }
    };
    const onDisconnect = () => { console.log('[realtime] socket disconnected'); setConnected(false); };
    const onPresence = (m: any) => setPresence(m.presence);
    const onState = (m: any) => {
      if (m?.roomCode) setRoomCode(m.roomCode);
      const st = m?.state || m?.publicState || null;
      if (st) applyState(st);
    };
    const onAnswer = (m: any) => setLastAnswer(m);
    const onError = (m: any) => setError(m?.message || m?.code || 'Realtime error');

    socket.off('connect', onConnect);
    socket.off('disconnect', onDisconnect);
    socket.off('room:presence', onPresence);
    socket.off('room:state', onState);
    socket.off('gm:state', onState);
    socket.off('room:error', onError);
    socket.off('round:answer_result', onAnswer);

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room:presence', onPresence);
    socket.on('room:state', onState);
    socket.on('gm:state', onState);
    socket.on('room:error', onError);
    socket.on('round:answer_result', onAnswer);

    if (socket.connected) setConnected(true);
    const ack = await joinRealtimeRoom({ sessionId, roomCode: roomCodeInput, role: 'gm', token, language: languageRef.current });
    console.log('[realtime] join ack', ack);
    if (ack?.success) {
      setRoomCode(ack.roomCode);
      if (ack.state) applyState(ack.state);
      setError(null);
    } else {
      setError(ack?.error?.message || 'No se pudo unir a la sala realtime');
    }
  }, [applyState]);

  useEffect(() => {
    if (!enabled) {
      console.log('[realtime] disabled, playMode not digital');
      return;
    }
    const pendingRoomCode = gameSessionService.getPendingRoomCode();
    const pendingGmToken = gameSessionService.getPendingGmToken();
    const sessionId = gameSessionService.getCurrentSessionId();
    const token = gameSessionService.getCurrentSessionToken();
    console.log('[realtime] effect', { enabled, pendingRoomCode, hasSessionId: !!sessionId, hasToken: !!token });

    if (pendingRoomCode) {
      connect({ roomCode: pendingRoomCode, token: pendingGmToken || token || undefined, sessionId: sessionId || undefined });
    } else if (sessionId && token) {
      connect({ sessionId, token });
    } else if (sessionId) {
      connect({ sessionId, token: token || undefined });
    } else {
      setError('No hay session/código para conectar');
      console.log('[realtime] no session/code available');
    }
  }, [enabled, connect]);

  const sendAnswer = useCallback(async (payload: { optionId: string; playerId?: string }) => {
    const ack = await requestRealtime('player:answer', payload);
    if (!ack?.success) {
      setError(ack?.error?.message || 'No se pudo enviar respuesta');
    } else {
      setError(null);
      setLastAnswer((prev: any) => ({
        ...(prev || {}),
        playerId: payload.playerId,
        optionId: payload.optionId,
        correct: ack.correct,
        roundResolved: ack.roundResolved,
        winnerId: ack.winnerId || null,
        pointsAwarded: ack.pointsAwarded || 0,
        gameOver: ack.gameOver || false,
        answers: ack.answers || prev?.answers || [],
      }));
    }
    return ack;
  }, []);

  const emitGm = useCallback(async (event: string, payload: any = {}) => {
    const ack = await requestRealtime(event, payload);
    setError(ack?.success ? null : ack?.error?.message || `Error: ${event}`);
    return ack;
  }, []);

  useEffect(() => {
    if (languageRef.current === language) return;
    languageRef.current = language;
    // Sin conexión no hace falta: el idioma viaja al volver a entrar en la sala.
    if (enabled && connected) void emitGm('gm:set_language', { language });
  }, [enabled, connected, language, emitGm]);

  /** Otra partida en la misma sala, con los mismos jugadores y la misma música. */
  const playAgain = useCallback(async (worldTourRoutes: Record<string, BoardTile[]>) => {
    const token = gameSessionService.getCurrentSessionToken();
    const ack = await emitGm('gm:play_again', { token, worldTourRoutes });
    if (ack?.success) {
      // Al reconectar hay que volver a esta partida, no a la que terminó.
      lastJoinRef.current = { ...lastJoinRef.current, sessionId: ack.sessionId, token: ack.capabilityToken };
      await gameSessionService.switchSession(ack.sessionId, ack.capabilityToken);
    }
    return ack;
  }, [emitGm]);

  return { connected, roomCode, presence, error, publicState, lastAnswer, connect, sendAnswer, emitGm, playAgain, setLastAnswer };
}
