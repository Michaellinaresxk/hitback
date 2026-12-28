import { useEffect, useState } from 'react';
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

  useEffect(() => {
    if (!enabled) return;
    const sessionId = gameSessionService.getCurrentSessionId();
    const token = gameSessionService.getCurrentSessionToken();
    if (!sessionId || !token) {
      setError('No hay sesión/token para realtime');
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

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room:presence', onPresence);
    socket.on('room:state', onState);
    socket.on('room:error', onError);

    if (socket.connected) setConnected(true);
    joinRealtimeRoom({ sessionId, role: 'gm', token }).then((ack) => {
      if (ack?.success) {
        setRoomCode(ack.roomCode);
        setError(null);
      } else {
        setError(ack?.error?.message || 'No se pudo unir a la sala realtime');
      }
    });

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room:presence', onPresence);
      socket.off('room:state', onState);
      socket.off('room:error', onError);
      // keep socket singleton? disconnect to avoid leaks on leave
      disconnectRealtimeSocket();
    };
  }, [enabled]);

  return { connected, roomCode, presence, error };
}
