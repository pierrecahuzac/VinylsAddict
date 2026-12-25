// URL publique de la page release Discogs (FR) à partir de l'id stocké
// en base (release id — jamais un master id : l'import et la résolution
// de prix ne stockent que des releases).
export const discogsReleaseUrl = (
  id?: number | string | null,
): string | null => {
  if (id === null || id === undefined || id === "") return null;
  return `https://www.discogs.com/fr/release/${id}`;
};
