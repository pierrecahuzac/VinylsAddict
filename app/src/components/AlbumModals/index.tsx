import { useRef, useState, type SyntheticEvent } from "react";
import { IoCloseOutline, IoWarningOutline } from "react-icons/io5";
import api from "../../lib/axios";
import useToast from "../../hooks/useToast";
import { useModalA11y } from "../../hooks/useModalA11y";
import type { AlbumData } from "../../types/album";

interface EditFormState {
  title: string;
  artist: string;
  year: string;
  coverUrl: string;
  color: string;
  editionSize: string;
}

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-[#0a0a0a] p-3 text-white transition-all focus:border-[#10b981] focus:outline-none";

// Modale d'édition d'un album du catalogue — partagée entre le dashboard
// admin et la fiche album (créateur ou admin uniquement).
export const AlbumEditModal = ({
  album,
  onClose,
  onSaved,
}: {
  album: AlbumData;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) => {
  const [form, setForm] = useState<EditFormState>({
    title: album.title || "",
    artist: album.artist || "",
    year: album.releaseDate != null ? String(album.releaseDate) : "",
    coverUrl: album.coverUrl || "",
    color: album.color || "",
    editionSize: album.editionSize != null ? String(album.editionSize) : "",
  });
  const [isSaving, setIsSaving] = useState(false);
  const { onError, onSuccess } = useToast();
  const modalRef = useRef<HTMLDivElement>(null);
  useModalA11y(modalRef, onClose, true);

  const handleChange = (key: keyof EditFormState, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const submitEdit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();

    const editionSize =
      form.editionSize.trim() === "" ? null : Number(form.editionSize);
    if (
      editionSize !== null &&
      (!Number.isInteger(editionSize) || editionSize < 1)
    ) {
      onError("Le nombre d'exemplaires doit être un entier positif.");
      return;
    }

    setIsSaving(true);
    try {
      await api.put(`/albums/${album.id}`, {
        title: form.title.trim(),
        artist: form.artist.trim(),
        year: form.year ? Number(form.year) : null,
        coverUrl: form.coverUrl.trim() || null,
        color: form.color.trim() || null,
        editionSize,
      });
      onSuccess("Album mis à jour");
      onClose();
      await onSaved();
    } catch (error) {
      console.error(error);
      onError("Erreur lors de la mise à jour de l'album");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      ref={modalRef}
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
            onClick={onClose}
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
              value={form.title}
              onChange={(e) => handleChange("title", e.target.value)}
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
              value={form.artist}
              onChange={(e) => handleChange("artist", e.target.value)}
              className={fieldClass}
            />
          </label>
          <label className="space-y-1">
            <span className="ml-1 text-[10px] font-black uppercase tracking-widest text-gray-500">
              Année
            </span>
            <input
              type="number"
              value={form.year}
              onChange={(e) => handleChange("year", e.target.value)}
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
              value={form.editionSize}
              onChange={(e) => handleChange("editionSize", e.target.value)}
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
            value={form.coverUrl}
            onChange={(e) => handleChange("coverUrl", e.target.value)}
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
            value={form.color}
            onChange={(e) => handleChange("color", e.target.value)}
            placeholder="Ex : Bleu translucide"
            className={fieldClass}
          />
        </label>

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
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
  );
};

// Confirmation de suppression d'un album du catalogue — partagée entre le
// dashboard admin et la fiche album (créateur ou admin uniquement).
export const AlbumDeleteModal = ({
  album,
  onClose,
  onDeleted,
}: {
  album: AlbumData;
  onClose: () => void;
  onDeleted: () => void | Promise<void>;
}) => {
  const { onError, onSuccess } = useToast();
  const modalRef = useRef<HTMLDivElement>(null);
  useModalA11y(modalRef, onClose, true);

  const submitDelete = async () => {
    try {
      await api.delete(`/albums/${album.id}`);
      onSuccess("Album supprimé du catalogue");
      onClose();
      await onDeleted();
    } catch (error) {
      console.error(error);
      onError("Erreur lors de la suppression de l'album");
    }
  };

  return (
    <div
      ref={modalRef}
      role="dialog"
      aria-modal="true"
      aria-label="Supprimer l'album"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-white/10 bg-[#18181b] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 p-5">
          <h3 className="flex items-center gap-2 text-lg font-bold text-white">
            <IoWarningOutline className="text-red-500" size={20} aria-hidden />{" "}
            Supprimer l'album ?
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 transition-colors hover:text-white"
            aria-label="Fermer"
          >
            <IoCloseOutline size={24} aria-hidden />
          </button>
        </div>
        <div className="space-y-5 p-6">
          <p className="text-sm text-gray-300">
            <span className="font-bold text-white">{album.title}</span> de{" "}
            {album.artist} sera retiré du catalogue, ainsi que de{" "}
            <span className="font-bold text-white">
              toutes les collections et wishlists
            </span>{" "}
            des membres.
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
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
  );
};
