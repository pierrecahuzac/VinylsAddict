import { IoCloseOutline, IoSearchOutline } from "react-icons/io5";

interface SearchFilterProps {
  value: string;
  onChange: (value: string) => void;
  /** Résultats trouvés / total — affiché à droite du champ. */
  count?: { found: number; total: number };
  placeholder?: string;
}

// Barre de recherche qui filtre la liste affichée (titre + artiste).
// Le filtre est purement local : instantané, aucune requête.
const SearchFilter = ({
  value,
  onChange,
  count,
  placeholder = "Rechercher un album, un artiste…",
}: SearchFilterProps) => (
  <div className="relative w-full">
    <IoSearchOutline
      size={16}
      aria-hidden
      className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
    />
    <input
      type="search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      aria-label="Rechercher un album ou un artiste"
      className="w-full rounded-full border border-white/10 bg-white/5 py-2.5 pl-11 pr-11 text-sm text-white outline-none transition-colors placeholder:text-gray-500 focus:border-[#10b981]/60"
    />
    {value ? (
      <button
        type="button"
        onClick={() => onChange("")}
        aria-label="Effacer la recherche"
        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-gray-500 transition-colors hover:text-white"
      >
        <IoCloseOutline size={16} aria-hidden />
      </button>
    ) : null}
    {count && value.trim() ? (
      <p
        role="status"
        className="mt-1.5 px-2 text-center text-[11px] text-gray-500"
      >
        <span className="font-bold text-[#10b981]">{count.found}</span>
        {count.found > 1 ? " résultats" : " résultat"} sur {count.total}
      </p>
    ) : null}
  </div>
);

export default SearchFilter;
