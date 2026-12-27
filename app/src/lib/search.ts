// Recherche instantanée (côté client, aucune requête réseau) :
// insensible à la casse et aux accents, et TOUS les mots saisis doivent
// apparaître — dans le titre ou l'artiste.
//   « les voya »  → « Les Voyages De L'âme »
//   « alcest spir » → « Spiritual Instinct » (Alcest)

export const normalizeForSearch = (value: string): string =>
  String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

export const matchesSearch = (
  query: string,
  ...fields: Array<string | null | undefined>
): boolean => {
  const needle = normalizeForSearch(query).trim();
  if (!needle) return true;
  const haystack = normalizeForSearch(fields.filter(Boolean).join(" "));
  return needle.split(/\s+/).every((word) => haystack.includes(word));
};
