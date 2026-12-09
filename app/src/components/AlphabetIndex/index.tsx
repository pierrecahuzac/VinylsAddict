import { ALPHABET, type AlbumGroup } from "../../lib/alphabet";

interface AlphabetIndexProps<T> {
  groups: AlbumGroup<T>[];
  onSelect: (letter: string) => void;
}

const AlphabetIndex = <T,>({ groups, onSelect }: AlphabetIndexProps<T>) => {
  const available = new Set(groups.map((group) => group.letter));

  return (
    <nav
      aria-label="Index alphabétique"
      className="sticky top-2 z-10 flex flex-wrap justify-center gap-1 rounded-xl bg-black/70 p-2 backdrop-blur-sm sm:top-4 sm:w-9 sm:flex-col sm:flex-nowrap sm:bg-transparent sm:p-0 sm:backdrop-blur-none"
    >
      {ALPHABET.map((letter) => {
        const hasAlbums = available.has(letter);
        return (
          <button
            key={letter}
            type="button"
            onClick={() => onSelect(letter)}
            disabled={!hasAlbums}
            aria-label={
              hasAlbums
                ? `Aller à la lettre ${letter}`
                : `Aucun album pour la lettre ${letter}`
            }
            className={`flex h-6 w-6 items-center justify-center rounded text-[10px] font-bold transition-colors sm:h-6 sm:w-7 ${
              hasAlbums
                ? "text-[#10b981] hover:bg-[#10b981]/20 hover:text-white"
                : "text-gray-600 cursor-not-allowed"
            }`}
          >
            {letter}
          </button>
        );
      })}
    </nav>
  );
};

export default AlphabetIndex;
