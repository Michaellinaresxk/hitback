import { io, Socket } from 'socket.io-client';
import { getApiBaseUrl } from '@/constants/Api';

export type RealtimeRole = 'gm' | 'player' | 'display';

let socket: Socket | null = null;

export function getRealtimeSocket(): Socket {
  if (socket) return socket;
  socket = io(getApiBaseUrl(), { transports: ['websocket', 'polling'] });
  return socket;
}

export function disconnectRealtimeSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export function joinRealtimeRoom(payload: {
  sessionId?: string;
  roomCode?: string;
  role: RealtimeRole;
  token?: string;
  playerId?: string;
  displayName?: string;
}) {
  const s = getRealtimeSocket();
  return new Promise<any>((resolve) => {
    s.emit('room:join', payload, (ack: any) => resolve(ack));
  });
}

export function emitBuzzOpen(roundId: string, windowMs = 15000) {
  const s = getRealtimeSocket();
  return new Promise<any>((resolve) => s.emit('gm:buzz_open', { roundId, windowMs }, resolve));
}

export function emitBuzzClose(roundId: string) {
  const s = getRealtimeSocket();
  return new Promise<any>((resolve) => s.emit('gm:buzz_close', { roundId }, resolve));
}

export function emitResolve(payload: { roundId?: string; winnerId: string | null; scoreModifiers?: any; idempotencyKey?: string }) {
  const s = getRealtimeSocket();
  return new Promise<any>((resolve) => s.emit('gm:resolve', payload, resolve));
}
