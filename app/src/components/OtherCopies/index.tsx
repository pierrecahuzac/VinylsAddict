import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { IoLayersOutline } from "react-icons/io5";
import { translateColorToFr } from "../../lib/color.ts";
import ColorSwatch from "../ColorSwatch/index.tsx";
import type { AlbumData } from "../../types/album.ts";

// « Autres exemplaires au catalogue » : les autres fiches catalogue portant
// le même titre exact (donc les autres couleurs/éditions déjà présentes dans
// l'app), chacune renvoyant vers sa fiche. Rien ne s'affiche s'il n'y en a pas.
const OtherCopies = ({ title, currentId }: { title?: string; currentId?: string }) => {
  const [others, setOthers] = useState<AlbumData[]>([]);

  useEffect(() => {
    if (!title) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await axios.get(
          `${import.meta.env.VITE_BACKEND_URL_DEV}/albums?title=${encodeURIComponent(title)}&take=200`,
          { withCredentials: true },
        );
        const list: AlbumData[] = Array.isArray(res.data) ? res.data : [];
        if (!cancelled) {
          setOthers(list.filter((a) => a.id !== currentId));
        }
      } catch {
        if (!cancelled) setOthers([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [title, currentId]);

  if (!others.length) return null;

  return (
    <section aria-label="Autres exemplaires au catalogue" className="w-full space-y-3">
      <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-widest text-gray-400">
        <IoLayersOutline className="text-[#10b981]" size={16} aria-hidden />
        Autres exemplaires au catalogue
        <span className="text-[11px] font-bold normal-case tracking-normal text-gray-500">
          ({others.length} autre{others.length > 1 ? "s" : ""})
        </span>
      </h2>
      <ul className="space-y-2">
        {others.map((other) => (
          <li key={other.id}>
            <Link
              to={`/album/${other.id}`}
              className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-2.5 transition-colors hover:border-[#10b981]/50 hover:bg-white/10"
            >
              <img
                src={other.coverUrl || "/placeholder.jpg"}
                alt=""
                loading="lazy"
                className="h-12 w-12 shrink-0 rounded-xl object-cover"
              />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 truncate text-sm font-semibold text-gray-100">
                  <ColorSwatch color={other.color} />
                  {other.color ? translateColorToFr(other.color) : "Couleur non précisée"}
                </span>
                <span className="block truncate text-xs text-gray-500">
                  {[other.releaseDate, other.vinylVariant?.nameFR || other.vinylVariant?.nameEN,
                    other.editionSize ? `édition limitée à ${other.editionSize} ex.` : null]
                    .filter(Boolean)
                    .join(" • ") || other.artist}
                </span>
              </span>
              <span className="shrink-0 text-xs font-bold text-[#10b981]">Voir →</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default OtherCopies;
