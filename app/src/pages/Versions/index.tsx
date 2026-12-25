import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import Album from "../../components/Album/index.tsx";
import { IoArrowBackOutline, IoOpenOutline } from "react-icons/io5";
import { ALBUM_GRID_CLASS } from "../../lib/layout.ts";
import { translateColorToFr } from "../../lib/color.ts";
import { discogsReleaseUrl } from "../../lib/discogs.ts";

interface VersionAlbum {
  id: string;
  title: string;
  artist: string;
  coverUrl?: string;
  releaseDate?: number | string;
  color?: string;
  discogsId?: number | string | null;
  vinylVariant?: { name?: string; nameFR?: string } | null;
  format?: { name: string; speed?: string | null } | null;
}

const Versions = () => {
  const { title } = useParams<{ title: string }>();
  const navigate = useNavigate();
  const decodedTitle = title ? decodeURIComponent(title) : "";
  const [albums, setAlbums] = useState<VersionAlbum[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchVersions = async () => {
      if (!decodedTitle) return;
      try {
        setIsLoading(true);
        const res = await axios.get(
          `${import.meta.env.VITE_BACKEND_URL_DEV}/albums?title=${encodeURIComponent(decodedTitle)}`,
          { withCredentials: true }
        );
        setAlbums(Array.isArray(res.data) ? res.data : []);
      } catch (e) {
        console.error("Erreur fetch versions", e);
        setAlbums([]);
      } finally {
        setIsLoading(false);
      }
    };
    fetchVersions();
  }, [decodedTitle]);

  const openAlbumDetails = (albumId: string) => {
    navigate(`/album/${albumId}`);
  };

  const artist = albums[0]?.artist || "";

  return (
    <div className="p-4 flex flex-col gap-6 max-w-6xl mx-auto w-full">
      <header className="space-y-3">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-sm text-gray-400 hover:text-white transition"
        >
          <IoArrowBackOutline size={18} aria-hidden /> Retour
        </button>
        <h1 className="text-3xl font-black text-white tracking-tight">
          {decodedTitle}
        </h1>
        {artist && (
          <button
            onClick={() => navigate(`/artist/${encodeURIComponent(artist)}`)}
            className="text-sm text-[#10b981] hover:underline"
          >
            {artist}
          </button>
        )}
        <div className="text-gray-400 text-sm">
          {isLoading ? (
            <span role="status" className="animate-pulse text-[#10b981]">Chargement…</span>
          ) : (
            <>
              <span className="text-[#10b981] font-bold">{albums.length}</span> version{albums.length > 1 ? "s" : ""} disponible{albums.length > 1 ? "s" : ""}
            </>
          )}
        </div>
      </header>

      <section className="w-full">
        <h2 className="sr-only">Versions de {decodedTitle}</h2>
        {isLoading ? (
          <div className="flex justify-center py-10">
            <p role="status" className="text-[#10b981] animate-pulse">Chargement des pressages…</p>
          </div>
        ) : albums.length === 0 ? (
          <p className="text-center text-gray-500 py-10 italic">
            Aucune version trouvée pour {decodedTitle}.
          </p>
        ) : (
          <div role="list" className={ALBUM_GRID_CLASS}>
            {albums.map((item) => {
              const discogsUrl = discogsReleaseUrl(item.discogsId);
              return (
              <div key={item.id} role="listitem" className="relative">
                <Album
                  id={item.id}
                  title={item.title}
                  artist={item.artist}
                  cover={item.coverUrl}
                  year={String(item.releaseDate ?? "")}
                  color={item.color}
                  onClick={() => openAlbumDetails(item.id)}
                  className="w-full"
                  isListItem={false}
                />
                {/* Lien Discogs de la pression */}
                {discogsUrl && (
                  <a
                    href={discogsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Voir ${item.title} sur Discogs`}
                    className="absolute top-2 left-2 z-10 flex items-center gap-1 bg-[#0a0a0a]/80 backdrop-blur text-white text-[10px] px-2 py-1 rounded-full border border-white/20 hover:border-[#10b981] hover:text-[#10b981] transition-colors"
                  >
                    Discogs <IoOpenOutline size={10} aria-hidden />
                  </a>
                )}
                {/* Variante badge */}
                <div className="absolute top-2 right-2 flex gap-1">
                  {item.color && (
                    <span className="bg-[#0a0a0a]/80 backdrop-blur text-white text-[10px] px-2 py-1 rounded-full border border-white/20">
                      {translateColorToFr(item.color)}
                    </span>
                  )}
                  {item.vinylVariant && (
                    <span className="bg-[#10b981] text-gray-900 text-[10px] px-2 py-1 rounded-full font-bold">
                      {item.vinylVariant.nameFR || item.vinylVariant.name}
                    </span>
                  )}
                </div>
              </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export default Versions;
