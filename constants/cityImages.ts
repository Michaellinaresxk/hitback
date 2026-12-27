import { TileType } from '@/types/worldTour.types';

// Concert/city atmosphere photos (Unsplash). Used as visual backdrop for city arrival.
// Remote images keep the bundle small; expo-image handles caching + blur placeholders.
const CONCERT = 'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=1200&q=80&auto=format&fit=crop';
const FESTIVAL = 'https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?w=1200&q=80&auto=format&fit=crop';
const STAGE = 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=1200&q=80&auto=format&fit=crop';
const CROWD = 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1200&q=80&auto=format&fit=crop';
const BAND = 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=1200&q=80&auto=format&fit=crop';
const NEON = 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=1200&q=80&auto=format&fit=crop';
const LIVE = 'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=1200&q=80&auto=format&fit=crop';
const CLUB = 'https://images.unsplash.com/photo-1598387993441-a364f854c3e1?w=1200&q=80&auto=format&fit=crop';

const TILE_FALLBACK: Record<TileType, string> = {
  concert: CONCERT,
  festival: FESTIVAL,
  rival_band: BAND,
  sold_out: STAGE,
};

// Per-city overrides for variety (falls back by tile type).
const CITY_IMAGES: Record<string, string> = {
  cbgb: CLUB,
  cavern: BAND,
  whisky: NEON,
  '100club': CLUB,
  molotow: LIVE,
  barbaNegra: STAGE,
  blueNote: NEON,
  cemento: CROWD,
  fillmore: LIVE,
  roxy: CLUB,
  fabric: NEON,
  berghain: NEON,
  wacken: FESTIVAL,
  coachella: FESTIVAL,
  wembley: STAGE,
  defJam: CROWD,
  motown: BAND,
  studio54: NEON,
  sunStudio: BAND,
  abbeyRoad: LIVE,
  glastonbury: FESTIVAL,
};

export function getCityImage(cityId: string, tileType: TileType): string {
  return CITY_IMAGES[cityId] ?? TILE_FALLBACK[tileType] ?? CONCERT;
}
