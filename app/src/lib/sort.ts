import { groupAlbumsByInitial, type AlbumGroup } from "./alphabet";

export type SortKey = "year" | "title" | "artist";
export type SortDirection = "asc" | "desc";

export interface SortState {
  key: SortKey;
  direction: SortDirection;
}

// Un tri donne lieu à l'index par lettre seulement s'il classe sur un champ
// textuel : titre (A–Z par défaut ou « Album ») ou artiste. L'année n'a pas
// de lettre — on reste sur une grille simple.
export const isLetterGroupable = (sort: SortState | null): boolean =>
  !sort || sort.key === "title" || sort.key === "artist";

// Groupes par lettre adaptés au tri en cours : sur le titre pour l'A–Z par
// défaut et « Album », sur l'artiste pour « Artiste ». Les groupes suivent le
// sens du tri (Z→A en descendant) pour rester cohérents avec l'affichage.
export const groupAlbumsForSort = <T,>(
  items: T[],
  sort: SortState | null,
  getters: { title: (item: T) => string; artist: (item: T) => string },
): AlbumGroup<T>[] => {
  if (!isLetterGroupable(sort)) return [];
  const pick = sort?.key === "artist" ? getters.artist : getters.title;
  const groups = groupAlbumsByInitial(items, pick);
  return sort?.direction === "desc" ? [...groups].reverse() : groups;
};

// Sérialisation URL (`?tri=title.asc`) : le tri (et la recherche) survivent
// à l'ouverture d'une fiche puis au retour arrière, et l'URL reste partageable.
export const parseSortParam = (param: string | null): SortState | null => {
  if (!param) return null;
  const [key, direction] = param.split(".");
  if (key !== "year" && key !== "title" && key !== "artist") return null;
  return { key, direction: direction === "desc" ? "desc" : "asc" };
};

export const formatSortParam = (sort: SortState | null): string | null =>
  sort ? `${sort.key}.${sort.direction}` : null;

export const nextSort = (current: SortState | null, key: SortKey): SortState => {
  if (current?.key === key) {
    return { key, direction: current.direction === "asc" ? "desc" : "asc" };
  }
  return { key, direction: key === "year" ? "desc" : "asc" };
};

interface SortGetters<T> {
  title: (item: T) => string;
  artist: (item: T) => string;
  year: (item: T) => number | string | null | undefined;
}

export const sortAlbumsBy = <T,>(
  items: T[],
  sort: SortState,
  getters: SortGetters<T>,
): T[] => {
  const valueOf = (item: T): number | string =>
    sort.key === "year"
      ? Number(getters.year(item) ?? 0)
      : sort.key === "artist"
        ? getters.artist(item)
        : getters.title(item);

  return [...items].sort((a, b) => {
    const aValue = valueOf(a);
    const bValue = valueOf(b);
    const comparison =
      typeof aValue === "number" && typeof bValue === "number"
        ? aValue - bValue
        : String(aValue).localeCompare(String(bValue), "fr", {
            sensitivity: "base",
          });
    return sort.direction === "asc" ? comparison : -comparison;
  });
};
