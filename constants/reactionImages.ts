// Escenas de Unsplash sin personas reconocibles: el titular es una broma sobre un jugador.
// Mantener igual que src/data/reactionPhotos.ts en la web.
const REACTION_PHOTOS: Record<string, string> = {
  ARTIST_HOLD: '1794123879907-1017ace38664',
  MUTE: '1511671782779-c97d3d27a1d4',
  STOP_BLAST: '1774967550635-182fb37cf31f',
  DUEL: '1779369958758-97376feb5aaa',
  ALLIANCE: '1778168199427-4e839943d20f',
  FEATURING: '1762952805560-130ccc74c3fa',
  RECORD_DEAL: '1521791055366-0d553872125f',
  ROYALTIES: '1771736007855-6cc95f244a85',
  COPYRIGHTS: '1769029265788-d7921a103403',
  SOLD_OUT: '1459749411175-04bf5292ceea',
  BAD_REVIEW: '1489599849927-2ee91cede3ba',
  MANAGEMENT_FEE: '1783686664022-1b3149c56e9f',
  CHARITY_SHOW: '1549465220-1a8b9238cd48',
};

export const getReactionImage = (cardType: string): string =>
  `https://images.unsplash.com/photo-${REACTION_PHOTOS[cardType] ?? REACTION_PHOTOS.SOLD_OUT}?w=1000&q=75&auto=format&fit=crop`;
