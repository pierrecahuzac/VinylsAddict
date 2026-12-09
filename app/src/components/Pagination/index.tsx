interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

const PAGE_SIZES = [12, 24, 48];

const Pagination = ({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
}: PaginationProps) => {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const buttonClass =
    "rounded-lg border border-white/10 px-3 py-2 text-xs font-bold text-gray-300 transition-colors hover:border-[#10b981] hover:text-[#10b981] disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-center gap-3 py-2"
    >
      <button
        type="button"
        className={buttonClass}
        onClick={() => onPageChange(page - 1)}
        disabled={page === 0}
      >
        ← Précédent
      </button>

      <span aria-live="polite" className="text-xs font-semibold text-gray-400">
        Page {page + 1} / {pageCount} ({total} albums)
      </span>

      <button
        type="button"
        className={buttonClass}
        onClick={() => onPageChange(page + 1)}
        disabled={page >= pageCount - 1}
      >
        Suivant →
      </button>

      <select
        aria-label="Albums par page"
        value={pageSize}
        onChange={(e) => onPageSizeChange(Number(e.target.value))}
        className="rounded-lg border border-white/10 bg-[#0a0a0a] px-3 py-2 text-xs text-white focus:border-[#10b981] focus:outline-none"
      >
        {PAGE_SIZES.map((size) => (
          <option key={size} value={size}>
            {size} / page
          </option>
        ))}
      </select>
    </nav>
  );
};

export default Pagination;
