import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
  IoCloseOutline,
  IoCreateOutline,
  IoEyeOutline,
  IoSearchOutline,
  IoTrashOutline,
  IoWarningOutline,
} from "react-icons/io5";

import api from "../../lib/axios";
import useToast from "../../hooks/useToast";
import { useModalA11y } from "../../hooks/useModalA11y";
import Pagination from "../Pagination";
import type { AlbumData } from "../../types/album";

interface EditFormState {
  title: string;
  artist: string;
  year: string;
  coverUrl: string;
  color: string;
  editionSize: string;
}

const emptyEditForm: EditFormState = {
  title: "",
  artist: "",
  year: "",
  coverUrl: "",
  color: "",
  editionSize: "",
};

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
  const [editForm, setEditForm] = useState<EditFormState>(emptyEditForm);
  const [isSaving, setIsSaving] = useState(false);
  const { onError, onSuccess } = useToast();
  const navigate = useNavigate();
  const editModalRef = useRef<HTMLDivElement>(null);
  const deleteModalRef = useRef<HTMLDivElement>(null);

  useModalA11y(editModalRef, () => setAlbumToEdit(null), Boolean(albumToEdit));
  useModalA11y(deleteModalRef, () => setAlbumToDelete(null), Boolean(albumToDelete));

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
    setEditForm({
      title: album.title || "",
      artist: album.artist || "",
      year: album.releaseDate != null ? String(album.releaseDate) : "",
      coverUrl: album.coverUrl || "",
      color: album.color || "",
      editionSize: album.editionSize != null ? String(album.editionSize) : "",
    });
  };

  const handleEditChange = (key: keyof EditFormState, value: string) => {
    setEditForm((prev) => ({ ...prev, [key]: value }));
  };

  const submitEdit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!albumToEdit) return;

    const editionSize = editForm.editionSize.trim() === "" ? null : Number(editForm.editionSize);
    if (editionSize !== null && (!Number.isInteger(editionSize) || editionSize < 1)) {
      onError("Le nombre d'exemplaires doit être un entier positif.");
      return;
    }

    setIsSaving(true);
    try {
      await api.put(`/albums/${albumToEdit.id}`, {
        title: editForm.title.trim(),
        artist: editForm.artist.trim(),
        year: editForm.year ? Number(editForm.year) : null,
        coverUrl: editForm.coverUrl.trim() || null,
        color: editForm.color.trim() || null,
        editionSize,
      });
      onSuccess("Album mis à jour");
      setAlbumToEdit(null);
      await fetchAlbums();
    } catch (error) {
      console.error(error);
      onError("Erreur lors de la mise à jour de l'album");
    } finally {
      setIsSaving(false);
    }
  };

  const submitDelete = async () => {
    if (!albumToDelete) return;
    try {
      await api.delete(`/albums/${albumToDelete.id}`);
      onSuccess("Album supprimé du catalogue");
      setAlbumToDelete(null);
      await fetchAlbums();
    } catch (error) {
      console.error(error);
      onError("Erreur lors de la suppression de l'album");
    }
  };

  const fieldClass =
    "w-full rounded-xl border border-white/10 bg-[#0a0a0a] p-3 text-white transition-all focus:border-[#10b981] focus:outline-none";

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
        <div
          ref={editModalRef}
          role="dialog"
          aria-modal="true"
          aria-label="Modifier l'album"
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={submitEdit}
            className="my-8 w-full max-w-lg space-y-5 rounded-2xl border border-white/10 bg-[#18181b] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <h3 className="text-lg font-bold text-white">Modifier l'album</h3>
              <button
                type="button"
                onClick={() => setAlbumToEdit(null)}
                className="text-gray-400 transition-colors hover:text-white"
                aria-label="Fermer"
              >
                <IoCloseOutline size={24} aria-hidden />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="ml-1 text-[10px] font-black uppercase tracking-widest text-gray-500">
                  Titre
                </span>
                <input
                  type="text"
                  required
                  value={editForm.title}
                  onChange={(e) => handleEditChange("title", e.target.value)}
                  className={fieldClass}
                />
              </label>
              <label className="space-y-1">
                <span className="ml-1 text-[10px] font-black uppercase tracking-widest text-gray-500">
                  Artiste
                </span>
                <input
                  type="text"
                  required
                  value={editForm.artist}
                  onChange={(e) => handleEditChange("artist", e.target.value)}
                  className={fieldClass}
                />
              </label>
              <label className="space-y-1">
                <span className="ml-1 text-[10px] font-black uppercase tracking-widest text-gray-500">
                  Année
                </span>
                <input
                  type="number"
                  value={editForm.year}
                  onChange={(e) => handleEditChange("year", e.target.value)}
                  className={fieldClass}
                />
              </label>
              <label className="space-y-1">
                <span className="ml-1 text-[10px] font-black uppercase tracking-widest text-gray-500">
                  Exemplaires (édition)
                </span>
                <input
                  type="number"
                  min="1"
                  value={editForm.editionSize}
                  onChange={(e) => handleEditChange("editionSize", e.target.value)}
                  className={fieldClass}
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="ml-1 text-[10px] font-black uppercase tracking-widest text-gray-500">
                URL de la pochette
              </span>
              <input
                type="text"
                value={editForm.coverUrl}
                onChange={(e) => handleEditChange("coverUrl", e.target.value)}
                placeholder="https://..."
                className={fieldClass}
              />
            </label>

            <label className="block space-y-1">
              <span className="ml-1 text-[10px] font-black uppercase tracking-widest text-gray-500">
                Couleur
              </span>
              <input
                type="text"
                value={editForm.color}
                onChange={(e) => handleEditChange("color", e.target.value)}
                placeholder="Ex : Transparent Blue"
                className={fieldClass}
              />
            </label>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setAlbumToEdit(null)}
                className="flex-1 rounded-xl bg-white/10 px-4 py-3 font-bold text-white transition-colors hover:bg-white/20"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="flex-1 rounded-xl bg-[#10b981] px-4 py-3 font-bold text-gray-950 transition-colors hover:bg-amber-400 disabled:opacity-50"
              >
                {isSaving ? "..." : "Enregistrer"}
              </button>
            </div>
          </form>
        </div>
      )}

      {albumToDelete && (
        <div
          ref={deleteModalRef}
          role="dialog"
          aria-modal="true"
          aria-label="Supprimer l'album"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-white/10 bg-[#18181b] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 p-5">
              <h3 className="flex items-center gap-2 text-lg font-bold text-white">
                <IoWarningOutline className="text-red-500" size={20} aria-hidden /> Supprimer l'album ?
              </h3>
              <button
                type="button"
                onClick={() => setAlbumToDelete(null)}
                className="text-gray-400 transition-colors hover:text-white"
                aria-label="Fermer"
              >
                <IoCloseOutline size={24} aria-hidden />
              </button>
            </div>
            <div className="space-y-5 p-6">
              <p className="text-sm text-gray-300">
                <span className="font-bold text-white">{albumToDelete.title}</span> de{" "}
                {albumToDelete.artist} sera retiré du catalogue, ainsi que de{" "}
                <span className="font-bold text-white">
                  toutes les collections et wishlists
                </span>{" "}
                des membres.
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setAlbumToDelete(null)}
                  className="flex-1 rounded-xl bg-gray-700 px-4 py-3 font-bold text-white transition-colors hover:bg-gray-600"
                >
                  Garder
                </button>
                <button
                  type="button"
                  onClick={submitDelete}
                  className="flex-1 rounded-xl bg-red-500 px-4 py-3 font-bold text-white shadow-lg shadow-red-500/20 transition-colors hover:bg-red-600"
                >
                  Supprimer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default AdminAlbums;
