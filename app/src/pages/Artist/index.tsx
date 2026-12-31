import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import Album from "../../components/Album/index.tsx";
import { IoArrowBackOutline, IoChevronDown, IoChevronUp } from "react-icons/io5";
import Shelf from "../../components/Shelf/index.tsx";
import { useMemo } from "react";

interface ArtistAlbum {
  id: string;
  title: string;
  artist: string;
  coverUrl?: string;
  releaseDate?: number | string;
  color?: string;
  genres?: Array<{ id: string; name: string; nameFR?: string }>;
}

const Artist = () => {
  const { name } = useParams<{ name: string }>();
  const navigate = useNavigate();
  const artistName = name ? decodeURIComponent(name) : "";
  const [albums, setAlbums] = useState<ArtistAlbum[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [bio, setBio] = useState<string | null>(null);
  const [bioExpanded, setBioExpanded] = useState(false);

  useEffect(() => {
    const fetchArtistAlbums = async () => {
      if (!artistName) return;
      try {
        setIsLoading(true);
        const res = await axios.get(
          `${import.meta.env.VITE_BACKEND_URL_DEV}/albums?artist=${encodeURIComponent(artistName)}`,
          { withCredentials: true }
        );
        setAlbums(Array.isArray(res.data) ? res.data : []);
      } catch (e) {
        console.error("Erreur fetch artist", e);
        setAlbums([]);
      } finally {
        setIsLoading(false);
      }
    };
    fetchArtistAlbums();
  }, [artistName]);

  useEffect(() => {
    if (!artistName) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await axios.get(
          `${import.meta.env.VITE_BACKEND_URL_DEV}/albums/artist-bio?name=${encodeURIComponent(artistName)}`,
          { withCredentials: true },
        );
        if (!cancelled) setBio(res.data?.bio || null);
      } catch {
        if (!cancelled) setBio(null);
      }
    })();
    return () => { cancelled = true; };
  }, [artistName]);


  // Discographie façon Bubble : albums triés par année, groupés en
  // étagères par décennie ; en-tête « série » avec genres et span d'années.
  const { byDecade, yearsLabel, topGenres } = useMemo(() => {
    const sorted = [...albums].sort((a, b) => Number(a.releaseDate || 0) - Number(b.releaseDate || 0));
    const years = sorted.map((a) => Number(a.releaseDate)).filter((y) => Number.isFinite(y) && y > 0);
    const genreCounts = new Map<string, number>();
    for (const a of albums) for (const g of a.genres || []) {
      const n = g.nameFR || g.name;
      genreCounts.set(n, (genreCounts.get(n) || 0) + 1);
    }
    const map = new Map<string, ArtistAlbum[]>();
    for (const a of sorted) {
      const y = Number(a.releaseDate);
      const label = Number.isFinite(y) && y > 0 ? `${Math.floor(y / 10) * 10}s` : "Sans année";
      if (!map.has(label)) map.set(label, []);
      map.get(label)!.push(a);
    }
    return {
      byDecade: [...map.entries()],
      yearsLabel: years.length ? (Math.min(...years) === Math.max(...years) ? `${Math.min(...years)}` : `${Math.min(...years)}–${Math.max(...years)}`) : null,
      topGenres: [...genreCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n]) => n),
    };
  }, [albums]);

  return (
    <div className="p-4 flex flex-col gap-6 max-w-6xl mx-auto w-full">
      <header className="space-y-3">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-sm text-gray-400 hover:text-white transition"
        >
          <IoArrowBackOutline size={18} aria-hidden /> Retour
        </button>
        <h1 className="text-3xl font-black text-white tracking-tight truncate">
          {artistName}
        </h1>
        <div className="text-gray-400 text-sm">
          {isLoading ? (
            <span role="status" className="animate-pulse text-[#10b981]">Chargement…</span>
          ) : (
            <>
              <span className="text-[#10b981] font-bold">{albums.length}</span> album{albums.length > 1 ? "s" : ""} trouvé{albums.length > 1 ? "s" : ""}
              {yearsLabel && <span> · {yearsLabel}</span>}
              {topGenres.length > 0 && <span> · {topGenres.join(" · ")}</span>}
            </>
          )}
        </div>
        {bio && (
          <div className="w-full">
            <p className={`text-sm leading-relaxed text-gray-300 ${bioExpanded ? "" : "line-clamp-3"}`}>
              {bio}
            </p>
            <button
              type="button"
              onClick={() => setBioExpanded((v) => !v)}
              aria-expanded={bioExpanded}
              className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-[#10b981] hover:underline"
            >
              {bioExpanded ? "Réduire" : "Lire la suite"}
              {bioExpanded ? <IoChevronUp size={14} aria-hidden /> : <IoChevronDown size={14} aria-hidden />}
            </button>
          </div>
        )}
      </header>

      <section className="w-full">
        <h2 className="sr-only">Albums de {artistName}</h2>
        {isLoading ? (
          <div className="flex justify-center py-10">
            <p role="status" className="text-[#10b981] animate-pulse">Chargement des vinyles…</p>
          </div>
        ) : albums.length === 0 ? (
          <p className="text-center text-gray-500 py-10 italic">
            Aucun album trouvé pour {artistName}.
          </p>
        ) : byDecade.length > 1 ? (
          <div className="space-y-8">
            {byDecade.map(([decade, items]) => (
              <section key={decade}>
                <h3 className="mb-3 border-b border-white/10 pb-1 text-lg font-black text-[#10b981]">
                  {decade} <span className="text-sm font-bold text-gray-500">· {items.length} album{items.length > 1 ? "s" : ""}</span>
                </h3>
                <div role="list" className="flex flex-col gap-1">
                  {items.map((item) => (
                    <Album variant="row" key={item.id} id={item.id} title={item.title} artist={item.artist} cover={item.coverUrl} year={String(item.releaseDate ?? "")} color={item.color} href={`/album/${item.id}`} className="w-full" />
                  ))}
                </div>
                <Shelf />
              </section>
            ))}
          </div>
        ) : (
          <div role="list" className="flex flex-col gap-1">
            {albums.map((item) => (
              <Album variant="row"
                id={item.id}
                key={item.id}
                title={item.title}
                artist={item.artist}
                cover={item.coverUrl}
                year={String(item.releaseDate ?? "")}
                color={item.color}
                href={`/album/${item.id}`}
                className="w-full"
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default Artist;
