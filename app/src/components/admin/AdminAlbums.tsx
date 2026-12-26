import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import {
  IoCreateOutline,
  IoEyeOutline,
  IoSearchOutline,
  IoTrashOutline,
} from "react-icons/io5";

import api from "../../lib/axios";
import useToast from "../../hooks/useToast";
import { AlbumEditModal, AlbumDeleteModal } from "../AlbumModals";
import Pagination from "../Pagination";
import type { AlbumData } from "../../types/album";

const AdminAlbums = () => {
  const [albums, setAlbums] = useState<AlbumData[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(12);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [albumToEdit, setAlbumToEdit] = useState<AlbumData | null>(null);
  const [albumToDelete, setAlbumToDelete] = useState<AlbumData | null>(null);
  const { onError } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(query.trim());
      setPage(0);
    }, 400);
    return () => clearTimeout(timer);
  }, [query]);

  const fetchAlbums = async () => {
    setIsLoading(true);
    try {
      const response = await api.get<AlbumData[]>("/albums", {
        params: {
          take: pageSize,
          skip: page * pageSize,
          q: search || undefined,
        },
      });
      setAlbums(Array.isArray(response.data) ? response.data : []);
      setTotal(Number(response.headers?.["x-total-count"]) || 0);
    } catch (error) {
      console.error(error);
      onError("Impossible de charger le catalogue");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchAlbums();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, search]);

  const openEditModal = (album: AlbumData) => {
    setAlbumToEdit(album);
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="px-2 text-xl font-semibold text-white">
          Gestion du catalogue{" "}
          <span className="text-sm font-normal text-gray-500">({total} album(s))</span>
        </h2>
        <div className="relative">
          <IoSearchOutline
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-gray-500"
            size={18}
          />
          <input
            type="search"
            aria-label="Rechercher un album par titre ou artiste"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un titre ou un artiste..."
            className="w-full rounded-xl border border-white/10 bg-[#0a0a0a] py-2.5 pr-3 pl-10 text-sm text-white placeholder:text-gray-600 focus:border-[#10b981] focus:outline-none sm:w-72"
          />
        </div>
      </div>

      {isLoading ? (
        <div role="status" className="flex flex-col gap-2">
          <span className="sr-only">Chargement des albums…</span>
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={`skeleton-${index}`}
              aria-hidden="true"
              className="h-[74px] animate-pulse rounded-xl border border-white/10 bg-white/5"
            />
          ))}
        </div>
      ) : albums.length === 0 ? (
        <p className="py-10 text-center text-gray-500 italic">Aucun album ne correspond à cette recherche.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {albums.map((album) => (
            <div
              key={album.id}
              className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#0a0a0a] p-3 transition-colors hover:border-[#10b981]/40"
            >
              <img
                src={album.coverUrl || "/placeholder.jpg"}
                alt={`Pochette de ${album.title}`}
                className="h-12 w-12 shrink-0 rounded-lg object-cover"
                loading="lazy"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-white">{album.title}</p>
                <p className="truncate text-xs text-gray-500">
                  {album.artist}
                  {album.releaseDate ? ` · ${album.releaseDate}` : ""}
                  {album.format?.name ? ` · ${album.format.name}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => navigate(`/album/${album.id}`)}
                  title="Voir la fiche"
                  aria-label={`Voir la fiche de ${album.title}`}
                  className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-white/5 hover:text-white"
                >
                  <IoEyeOutline size={18} aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => openEditModal(album)}
                  title="Modifier"
                  aria-label={`Modifier ${album.title}`}
                  className="rounded-lg p-2 text-[#10b981] transition-colors hover:bg-[#10b981]/10"
                >
                  <IoCreateOutline size={18} aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => setAlbumToDelete(album)}
                  title="Supprimer"
                  aria-label={`Supprimer ${album.title}`}
                  className="rounded-lg p-2 text-red-500 transition-colors hover:bg-red-500/10"
                >
                  <IoTrashOutline size={18} aria-hidden />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Pagination
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(0);
        }}
      />

      {albumToEdit && (
        <AlbumEditModal
          album={albumToEdit}
          onClose={() => setAlbumToEdit(null)}
          onSaved={fetchAlbums}
        />
      )}

      {albumToDelete && (
        <AlbumDeleteModal
          album={albumToDelete}
          onClose={() => setAlbumToDelete(null)}
          onDeleted={fetchAlbums}
        />
      )}
    </section>
  );
};

export default AdminAlbums;
