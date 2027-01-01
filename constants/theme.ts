/**
 * Único sitio con los colores de la app: penumbra de un venue, cristal esmerilado
 * y una sola luz cálida (`lamp`) reservada para la acción principal.
 * La web usa los mismos valores en `src/index.css`.
 */
export const theme = {
  hazeDeep: '#1A2530',
  haze: '#2A3A47',
  hazeLight: '#425766',
  ink: '#F3F5F4',
  mist: '#B9C5CC',
  lamp: '#F2C48D',
  onLamp: '#2A1E10',
  ok: '#A9D6BE',
  bad: '#F0B1A6',
  okSoft: 'rgba(169,214,190,0.2)',
  badSoft: 'rgba(240,177,166,0.18)',
  lampSoft: 'rgba(242,196,141,0.14)',
  glass: 'rgba(255,255,255,0.08)',
  glassStrong: 'rgba(255,255,255,0.16)',
  edge: 'rgba(255,255,255,0.17)',
  okEdge: 'rgba(169,214,190,0.5)',
  badEdge: 'rgba(240,177,166,0.5)',
  well: 'rgba(12,19,26,0.3)',
  panel: '#2A3843',
  scrim: 'rgba(14,21,28,0.74)',
  shadow: '#05090D',
  clear: 'transparent',
} as const;

/** Degradados con volumen: luz arriba, sombra abajo. */
export const gradients = {
  scene: [theme.hazeLight, theme.haze, theme.hazeDeep],
  glass: ['rgba(255,255,255,0.17)', 'rgba(255,255,255,0.05)'],
  panel: ['#3B4D5A', '#2A3843'],
  raised: ['#51646F', '#3A4B57'],
  lamp: ['#F8D8AE', '#F2C48D', '#E3AE72'],
} as const;
