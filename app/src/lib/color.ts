// Traduction EN → FR des couleurs de vinyle venues de Discogs
// (« Blue [Translucent] » → « Bleu [Translucide] »).
// La donnée reste stockée en anglais (canonical) : on ne traduit
// qu'à l'affichage, ce qui gardera la version EN de l'app gratuite.

const COLOR_FR: Record<string, string> = {
  // Couleurs (liste de référence EDITION_COLORS côté API)
  black: "noir",
  white: "blanc",
  red: "rouge",
  blue: "bleu",
  green: "vert",
  yellow: "jaune",
  orange: "orange",
  purple: "violet",
  pink: "rose",
  gold: "or",
  silver: "argent",
  grey: "gris",
  gray: "gris",
  brown: "marron",
  clear: "transparent",
  transparent: "transparent",
  turquoise: "turquoise",
  violet: "violet",
  maroon: "bordeaux",
  beige: "beige",
  cream: "crème",
  ivory: "ivoire",
  magenta: "magenta",
  teal: "sarcelle",
  indigo: "indigo",
  lime: "vert citron",
  navy: "marine",
  lavender: "lavande",
  charcoal: "charbon",
  sand: "sable",
  bronze: "bronze",
  copper: "cuivre",
  gunmetal: "gris acier",
  wine: "bordeaux",
  // Finitions / états
  translucent: "translucide",
  opaque: "opaque",
  marbled: "marbré",
  splatter: "éclaboussures",
  swirl: "tourbillonné",
  smoke: "fumée",
  striped: "rayé",
  colored: "coloré",
  color: "couleur",
  multi: "multi",
};

// Préserve la casse d'origine : « Blue » → « Bleu », « TRANSPARENT » →
// « TRANSPARENT », « translucent » → « translucide ».
const translateToken = (token: string): string => {
  const fr = COLOR_FR[token.toLowerCase()];
  if (!fr) return token;
  if (token.length > 1 && token === token.toUpperCase()) return fr.toUpperCase();
  return fr.charAt(0).toUpperCase() + fr.slice(1);
};

// Traduit chaque mot anglais connu, laisse passer le reste (motifs,
// sigles, ponctuation, crochets « [...] »).
export const translateColorToFr = (value?: string | null): string => {
  if (!value) return "";
  return value.replace(/[A-Za-z]+/g, translateToken);
};
