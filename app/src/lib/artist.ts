// Le champ artist d'un album est une chaîne joinée par ", " (le backend
// le stocke ainsi). On sépare les noms d'artistes pour pouvoir les traiter
// individuellement : liens vers la discographie de chaque artiste, filtres,
// tris, etc.
export const splitArtistNames = (artist?: string | null): string[] => {
  if (!artist) return [];
  return artist
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
};

// Libellé commun des artistes (ex. pour l'affichage) : "Hypno5e, A Backward…".
export const joinArtistNames = (artist?: string | null): string => {
  return splitArtistNames(artist).join(", ");
};
