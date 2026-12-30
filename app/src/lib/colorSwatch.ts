// Pastille de la couleur dominante d'un vinyle : première couleur nommée de
// la chaîne Discogs (« White Solid » → blanc, « Blue [Translucent] » → bleu).
// Les mentions de finition (marbled, splatter…) changent le libellé, pas la teinte.
// clear/transparent : rendu semi-transparent (la pastille se voit sur fond sombre).
const SWATCH: Record<string, string> = {
  black: "#171717",
  white: "#f8f8f5",
  red: "#dc2626",
  blue: "#2563eb",
  green: "#16a34a",
  yellow: "#eab308",
  orange: "#f97316",
  purple: "#9333ea",
  pink: "#ec4899",
  gold: "#d4af37",
  silver: "#c0c0c0",
  grey: "#6b7280",
  gray: "#6b7280",
  brown: "#92400e",
  clear: "rgba(255,255,255,0.35)",
  transparent: "rgba(255,255,255,0.35)",
  translucent: "rgba(255,255,255,0.45)",
  turquoise: "#14b8a6",
  violet: "#8b5cf6",
  maroon: "#7f1d1d",
  beige: "#d6c7a8",
  cream: "#f5eeda",
  ivory: "#fffff0",
  teal: "#0f766e",
  magenta: "#d946ef",
  lavender: "#c4b5fd",
  indigo: "#6366f1",
  lime: "#84cc16",
  navy: "#1e3a8a",
  charcoal: "#374151",
  bronze: "#b08d57",
  copper: "#b87333",
  wine: "#722f37",
  bone: "#e8e0cc",
  emerald: "#059669",
  blood: "#991b1b",
  ocean: "#0284c7",
  aqua: "#22d3ee",
  mint: "#6ee7b7",
  smoke: "#9ca3af",
  sand: "#d2b48c",
  gunmetal: "#4b5563",
};

export const colorSwatch = (color?: string | null): string | null => {
  if (!color) return null;
  for (const token of color.toLowerCase().match(/[a-z]+/g) || []) {
    if (SWATCH[token]) return SWATCH[token];
  }
  return null;
};
