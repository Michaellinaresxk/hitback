/** Al milisegundo: es lo que decide quién respondió primero. Igual que en la web. */
export function formatAnswerTime(ms: number, language: string) {
  const seconds = (ms / 1000).toFixed(3);
  return `${language.startsWith('en') ? seconds : seconds.replace('.', ',')} s`;
}
