import type { SortKey, SortState } from "../../lib/sort";

interface SortBarProps {
  sort: SortState | null;
  onSort: (key: SortKey) => void;
  onReset?: () => void;
}

const OPTIONS: { key: SortKey; label: string }[] = [
  { key: "year", label: "Année" },
  { key: "title", label: "Album" },
  { key: "artist", label: "Artiste" },
];

const chipClass = (active: boolean) =>
  `flex items-center gap-1 rounded-full border px-4 py-2 text-xs font-bold transition-colors ${
    active
      ? "border-[#10b981] bg-[#10b981]/20 text-[#10b981]"
      : "border-white/10 text-gray-400 hover:border-[#10b981]/50 hover:text-white"
  }`;

const SortBar = ({ sort, onSort, onReset }: SortBarProps) => (
  <section
    aria-label="Tri des albums"
    className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-white/5 p-3"
  >
    <span className="mr-1 text-[10px] font-black uppercase tracking-widest text-gray-500">
      Trier par
    </span>
    {onReset && (
      <button
        type="button"
        onClick={onReset}
        className={chipClass(!sort)}
        title="Vue par défaut, classée A–Z"
        aria-pressed={!sort}
      >
        A–Z
      </button>
    )}
    {OPTIONS.map(({ key, label }) => {
      const active = sort?.key === key;
      return (
        <button
          key={key}
          type="button"
          onClick={() => onSort(key)}
          className={chipClass(active)}
          aria-pressed={active}
        >
          {label}
          {active && <span aria-hidden>{sort?.direction === "asc" ? "↑" : "↓"}</span>}
        </button>
      );
    })}
  </section>
);

export default SortBar;
