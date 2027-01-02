/** El QR de la tele es el mismo que usan los jugadores: una dirección con `?code=ABC123`. */
export function roomCodeFromQr(data: string): string | null {
  return data.match(/[?&]code=([A-Z0-9]{6})(?=&|#|$)/i)?.[1].toUpperCase() ?? null;
}
