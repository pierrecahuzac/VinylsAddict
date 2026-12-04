export type SortKey = "year" | "title" | "artist";
export type SortDirection = "asc" | "desc";

export interface SortState {
  key: SortKey;
  direction: SortDirection;
}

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
