import { IoHeart, IoLibrary } from "react-icons/io5";
import type { AlbumProps } from "../../types/album";

const Album = ({
  id,
  title,
  artist,
  cover,
  year,
  color,
  onClick,
  className,
  isWishlisted,
  onToggleWishlist,
  isOwned,
}: AlbumProps) => {
  const wishlistAriaLabel = onToggleWishlist
    ? "Retirer de la wishlist"
    : "En wishlist";

  return (
    <div
      id={id}
      className={`group cursor-pointer ${className}`}
      onClick={() => onClick()}
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-white/5 shadow-lg ring-1 ring-white/5 transition-transform duration-300 group-hover:scale-[1.02] group-hover:shadow-2xl">
        <img
          src={cover || "/placeholder.jpg"}
          alt={title}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          loading="lazy"
        />
        {isOwned && (
          <div
            className="absolute top-2 left-2 z-10 flex items-center justify-center w-9 h-9 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-emerald-400 shadow-lg"
            aria-label="Dans ma collection"
            title="Dans ma collection"
          >
            <IoLibrary size={18} />
          </div>
        )}
        {isWishlisted && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist?.(id);
            }}
            className="absolute top-2 right-2 z-10 flex items-center justify-center w-9 h-9 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-red-500 hover:text-red-400 transition-colors shadow-lg"
            aria-label={wishlistAriaLabel}
          >
            <IoHeart size={18} fill="currentColor" />
          </button>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/0 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      </div>
      <div className="mt-3 px-1">
        <h3 className="text-white font-semibold text-sm leading-tight line-clamp-1 group-hover:text-[#10b981] transition-colors">
          {title}
        </h3>
        <p className="text-gray-400 text-xs truncate mt-0.5">{artist}</p>
        {(year || color) && (
          <span className="text-gray-500 text-[10px] font-medium mt-1 block">
            {year} {color && `• ${color}`}
          </span>
        )}
      </div>
    </div>
  );
};

export default Album;
