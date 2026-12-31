import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import Album from "../../components/Album/index.tsx";
import { IoArrowBackOutline, IoChevronDown, IoChevronUp } from "react-icons/io5";
import { ALBUM_GRID_CLASS } from "../../lib/layout.ts";

interface ArtistAlbum {
  id: string;
  title: string;
  artist: string;
  coverUrl?: string;
  releaseDate?: number | string;
  color?: string;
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
            </>
          )}
        </div>
        {bio && (
          <div className="max-w-2xl">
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
        ) : (
          <div role="list" className={ALBUM_GRID_CLASS}>
            {albums.map((item) => (
              <Album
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
