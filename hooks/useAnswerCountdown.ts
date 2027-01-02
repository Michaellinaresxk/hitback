import { useEffect, useState } from 'react';

const TICK_MS = 200;

/** Lo que queda para responder, medido por el servidor al enviar el estado. */
export interface AnswerTime {
  leftMs: number;
}

/** Segundos que quedan para responder, o null si no hay cuenta atrás. Igual que en la web. */
export function useAnswerCountdown(answerTime?: AnswerTime | null) {
  const [seconds, setSeconds] = useState<number | null>(null);
  useEffect(() => {
    if (!answerTime) {
      setSeconds(null);
      return;
    }
    const endsAt = Date.now() + answerTime.leftMs;
    const tick = () => setSeconds(Math.ceil(Math.max(0, endsAt - Date.now()) / 1000));
    tick();
    const timer = setInterval(tick, TICK_MS);
    return () => clearInterval(timer);
  }, [answerTime]);
  return seconds;
}
