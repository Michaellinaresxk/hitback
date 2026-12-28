import { useEffect, useState, useCallback } from 'react';
import { getRealtimeSocket, joinRealtimeRoom, disconnectRealtimeSocket } from '@/services/realtime/realtimeClient';
import { gameSessionService } from '@/services/GameSessionService';

type Presence = {
  gm: { connected: boolean };
  displays: { connectedCount: number };
  players: Array<{ playerId: string; name: string; connected: boolean }>;
};

export function useRealtimeRoom(enabled: boolean) {
  const [connected, setConnected] = useState(false);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [presence, setPresence] = useState<Presence | null>(null);
  const [error, setError] = useState<string | null>(null);

  const connect = useCallback(async (opts?: { sessionId?: string; roomCode?: string; token?: string }) => {
    const sessionId = opts?.sessionId || gameSessionService.getCurrentSessionId() || undefined;
    const token = opts?.token || gameSessionService.getCurrentSessionToken() || undefined;
    const roomCodeInput = opts?.roomCode || undefined;
    if ((!sessionId && !roomCodeInput) || !token) {
      setError('Falta sessionId/roomCode o GM token');
      return;
    }
    const socket = getRealtimeSocket();
    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    const onPresence = (m: any) => setPresence(m.presence);
    const onState = (m: any) => {
      if (m?.roomCode) setRoomCode(m.roomCode);
      if (m?.state?.roomCode) setRoomCode(m.state.roomCode);
    };
    const onError = (m: any) => setError(m?.message || m?.code || 'Realtime error');
    socket.off('connect', onConnect); socket.off('disconnect', onDisconnect);
    socket.off('room:presence', onPresence); socket.off('room:state', onState); socket.off('room:error', onError);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room:presence', onPresence);
    socket.on('room:state', onState);
    socket.on('room:error', onError);
    if (socket.connected) setConnected(true);
    const ack = await joinRealtimeRoom({ sessionId, roomCode: roomCodeInput, role: 'gm', token });
    if (ack?.success) { setRoomCode(ack.roomCode); setError(null); }
    else setError(ack?.error?.message || 'No se pudo unir a la sala realtime');
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const pendingRoomCode = gameSessionService.getPendingRoomCode();
    const pendingGmToken = gameSessionService.getPendingGmToken();
    const sessionId = gameSessionService.getCurrentSessionId();
    const token = gameSessionService.getCurrentSessionToken();

    // Preferred streaming flow: connect by roomCode (+ token if provided)
    if (pendingRoomCode) {
      connect({ roomCode: pendingRoomCode, token: pendingGmToken || token || undefined, sessionId: sessionId || undefined });
    } else if (sessionId && token) {
      // Legacy/create-in-expo flow
      connect({ sessionId, token });
    }
    return () => { disconnectRealtimeSocket(); };
  }, [enabled, connect]);

  return { connected, roomCode, presence, error, connect };
}
