export const ALPHABET = "#ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

export interface AlbumGroup<T> {
  letter: string;
  items: T[];
}

const getInitial = (title: string): string => {
  const first = (title || "").trim().charAt(0);
  if (!first) return "#";
  const normalized = first
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
  return /^[A-Z]$/.test(normalized) ? normalized : "#";
};

export const groupAlbumsByInitial = <T>(
  items: T[],
  getTitle: (item: T) => string,
): AlbumGroup<T>[] => {
  const grouped = new Map<string, T[]>();

  for (const item of items) {
    const letter = getInitial(getTitle(item));
    if (!grouped.has(letter)) grouped.set(letter, []);
    grouped.get(letter)!.push(item);
  }

  return ALPHABET.filter((letter) => grouped.has(letter)).map((letter) => ({
    letter,
    items: grouped.get(letter)!,
  }));
};
