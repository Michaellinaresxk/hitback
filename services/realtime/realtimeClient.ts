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
  language?: string;
}) {
  const s = getRealtimeSocket();
  return new Promise<any>((resolve) => {
    s.emit('room:join', payload, (ack: any) => resolve(ack));
  });
}

/** Preparar una ronda puede tardar: el servidor busca canción hasta tres veces. */
const REQUEST_TIMEOUT_MS = 20000;

/**
 * Pide algo al servidor y siempre termina: si la conexión se corta a medias, la respuesta
 * ya no llega nunca y los botones del GM se quedarían desactivados.
 */
export function requestRealtime(event: string, payload: unknown = {}) {
  const s = getRealtimeSocket();
  if (!s.connected) return Promise.resolve({ success: false, error: { message: 'Sin conexión' } });
  return new Promise<any>((resolve) => {
    s.timeout(REQUEST_TIMEOUT_MS).emit(event, payload, (error: Error | null, ack: any) =>
      resolve(error ? { success: false, error: { message: error.message } } : ack),
    );
  });
}

const CLOSE_ROOM_TIMEOUT_MS = 2000;

/** La tele prepara una sala nueva. Sin conexión no se espera: el GM tiene que poder salir. */
export function closeRealtimeRoom() {
  const s = getRealtimeSocket();
  if (!s.connected) return Promise.resolve();
  return new Promise<void>((resolve) => {
    s.timeout(CLOSE_ROOM_TIMEOUT_MS).emit('gm:close_room', {}, () => resolve());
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
