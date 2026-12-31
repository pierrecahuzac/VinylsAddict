import { Link } from "react-router-dom";
import { IoHeart, IoHeartOutline, IoLibrary } from "react-icons/io5";
import type { AlbumProps } from "../../types/album";
import { translateColorToFr } from "../../lib/color";
import { colorSwatch } from "../../lib/colorSwatch.ts";
import ColorSwatch from "../ColorSwatch/index.tsx";

const Album = ({
  id,
  title,
  artist,
  cover,
  year,
  color,
  editionSize,
  variantLabel,
  href,
  onClick,
  className,
  isWishlisted,
  onToggleWishlist,
  isOwned,
  isListItem = true,
  variant = "grid",
}: AlbumProps) => {
  // Liséré de la couleur dominante autour de la pochette (même teinte que la
  // pastille du badge) : la version se repère d'un coup d'œil dans la grille.
  const swatch = colorSwatch(color);

  // Présentation ligne façon Bubble : pochette à gauche, titre + artiste
  // à côté, les albums empilés en colonne.
  if (variant === "row") {
    const metaParts = [
      year && year !== "null" && year !== "undefined" ? year : null,
      variantLabel,
      editionSize ? `édition limitée à ${editionSize} ex.` : null,
    ].filter(Boolean);
    return (
      <div
        id={id}
        role={isListItem ? "listitem" : undefined}
        className={`group relative cursor-pointer ${className}`}
      >
        {href ? (
          <Link
            to={href}
            className="absolute inset-0 z-10 rounded-2xl"
            aria-label={`Voir ${title}${artist ? ` de ${artist}` : ""}`}
          />
        ) : (
          <button
            type="button"
            onClick={() => onClick?.()}
            className="absolute inset-0 z-10 rounded-2xl"
            aria-label={`Voir ${title}${artist ? ` de ${artist}` : ""}`}
          />
        )}
        {onToggleWishlist && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggleWishlist(id);
            }}
            aria-pressed={!!isWishlisted}
            aria-label={isWishlisted ? "Retirer de la wishlist" : "Ajouter à la wishlist"}
            title={isWishlisted ? "Retirer de la wishlist" : "Ajouter à la wishlist"}
            className={`absolute top-2 right-2 z-20 flex items-center justify-center w-9 h-9 rounded-full bg-black/60 backdrop-blur-md border shadow-lg transition-all hover:scale-110 active:scale-95 ${
              isWishlisted
                ? "border-white/10 text-red-500"
                : "border-white/15 text-white/80 hover:text-red-400"
            }`}
          >
            {isWishlisted ? (
              <IoHeart size={18} fill="currentColor" aria-hidden />
            ) : (
              <IoHeartOutline size={18} aria-hidden />
            )}
          </button>
        )}
        <div className="pointer-events-none flex items-center gap-3 rounded-2xl p-2 transition-colors group-hover:bg-white/5">
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-white/5 shadow-lg ring-1 ring-white/5 sm:h-24 sm:w-24">
            <img
              src={cover || "/placeholder.jpg"}
              alt={`Pochette de ${title}`}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              loading="lazy"
            />
            {swatch && (
              <span
                aria-hidden
                className="absolute inset-0 rounded-xl"
                style={{ boxShadow: `inset 0 0 0 2px ${swatch}` }}
              />
            )}
            {isOwned && (
              <span
                className="absolute top-1.5 left-1.5 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-emerald-400 shadow-lg"
                title="Dans ma collection"
              >
                <IoLibrary size={13} aria-hidden />
                <span className="sr-only">Dans ma collection</span>
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1 pr-10">
            <h3 className="text-[15px] font-semibold leading-snug text-white line-clamp-2 group-hover:text-[#10b981] transition-colors">
              {title}
            </h3>
            {artist && <p className="mt-0.5 truncate text-sm text-gray-300">{artist}</p>}
            {(metaParts.length > 0 || color) && (
              <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] font-medium text-gray-500">
                {metaParts.map((part, i) => (
                  <span key={i} className="inline-flex items-center gap-2">
                    {i > 0 && <span aria-hidden>•</span>}
                    {part}
                  </span>
                ))}
                {color && (
                  <span className="inline-flex items-center gap-1.5">
                    <ColorSwatch color={color} />
                    {translateColorToFr(color)}
                  </span>
                )}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div
      id={id}
      role={isListItem ? "listitem" : undefined}
      className={`group relative cursor-pointer ${className}`}
    >
      {/* Lien couvrant toute la carte : vrai <a> si href (onglet par clic
          molette / Ctrl+clic), sinon bouton accessible au clavier. */}
      {href ? (
        <Link
          to={href}
          className="absolute inset-0 z-10 rounded-2xl"
          aria-label={`Voir ${title}${artist ? ` de ${artist}` : ""}`}
        />
      ) : (
        <button
          type="button"
          onClick={() => onClick?.()}
          className="absolute inset-0 z-10 rounded-2xl"
          aria-label={`Voir ${title}${artist ? ` de ${artist}` : ""}`}
        />
      )}

      {/* Cœur wishlist : sibling du lien couvrant (z-20), JAMAIS dedans —
          sinon le clic suit le lien et ouvre la fiche au lieu de basculer. */}
      {onToggleWishlist && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onToggleWishlist(id);
          }}
          aria-pressed={!!isWishlisted}
          aria-label={isWishlisted ? "Retirer de la wishlist" : "Ajouter à la wishlist"}
          title={isWishlisted ? "Retirer de la wishlist" : "Ajouter à la wishlist"}
          className={`absolute top-2 right-2 z-20 flex items-center justify-center w-9 h-9 rounded-full bg-black/60 backdrop-blur-md border shadow-lg transition-all hover:scale-110 active:scale-95 ${
            isWishlisted
              ? "border-white/10 text-red-500"
              : "border-white/15 text-white/80 hover:text-red-400"
          }`}
        >
          {isWishlisted ? (
            <IoHeart size={18} fill="currentColor" aria-hidden />
          ) : (
            <IoHeartOutline size={18} aria-hidden />
          )}
        </button>
      )}

      <div className="pointer-events-none relative aspect-square w-full overflow-hidden rounded-2xl bg-white/5 shadow-lg ring-1 ring-white/5 transition-transform duration-300 group-hover:scale-[1.02] group-hover:shadow-2xl">
        <img
          src={cover || "/placeholder.jpg"}
          alt={`Pochette de ${title}`}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          loading="lazy"
        />
        {/* Liséré couleur : calque AU-DESSUS de l'image (un inset shadow sur
            le conteneur serait caché par la pochette qui le-frame). */}
        {swatch && (
          <span
            aria-hidden
            className="absolute inset-0 rounded-2xl"
            style={{ boxShadow: `inset 0 0 0 2px ${swatch}` }}
          />
        )}
        {isOwned && (
          <span
            className="absolute top-2 left-2 z-10 flex items-center justify-center w-9 h-9 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-emerald-400 shadow-lg"
            title="Dans ma collection"
          >
            <IoLibrary size={18} aria-hidden />
            <span className="sr-only">Dans ma collection</span>
          </span>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/0 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
        {color && (
          <span className="absolute bottom-2 left-2 z-10 inline-flex max-w-[85%] items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-md border border-white/15 shadow-lg">
            <ColorSwatch color={color} />
            <span className="truncate">{translateColorToFr(color)}</span>
          </span>
        )}
      </div>
      <div className="pointer-events-none mt-3 px-1">
        <h3 className="text-white font-semibold text-sm leading-tight line-clamp-1 group-hover:text-[#10b981] transition-colors">
          {title}
        </h3>
        <p className="text-gray-400 text-xs truncate mt-0.5">{artist}</p>
        {(() => {
          const editionParts = [
            year && year !== "null" && year !== "undefined" ? year : null,
            variantLabel,
            editionSize ? `édition limitée à ${editionSize} ex.` : null,
          ].filter(Boolean);
          return editionParts.length > 0 ? (
            <span className="text-gray-500 text-[10px] font-medium mt-1 block">
              {editionParts.join(" • ")}
            </span>
          ) : null;
        })()}
      </div>
    </div>
  );
};

export default Album;
