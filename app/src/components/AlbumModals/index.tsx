import { useEffect, useRef, useState, type ReactNode, type SyntheticEvent } from "react";
import { IoCloseOutline, IoWarningOutline } from "react-icons/io5";
import api from "../../lib/axios";
import useToast from "../../hooks/useToast";
import { useModalA11y } from "../../hooks/useModalA11y";
import type { AlbumData, AllMetadata, MetadataItem } from "../../types/album";
import {
  parseDateInputValue,
  toDateInputValue,
} from "../../lib/releaseDate";

interface EditFormState {
  title: string;
  artist: string;
  year: string;
  releaseMonth: string;
  releaseDay: string;
  coverUrl: string;
  color: string;
  editionSize: string;
  // Fiche technique : éditable comme à la création.
  barCode: string;
  trackCount: string;
  diskNumber: string;
  formatId: string;
  variantId: string;
  genreId: string;
  styleId: string;
  /** Tous les styles cochés (un album peut en porter plusieurs). */
  styleIds: string[];
}

// Sélecteur générique (mêmes libellés que la modale de création).
const SelectField = ({
  id,
  label,
  value,
  onChange,
  children,
  required,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
  required?: boolean;
}) => (
  <label className="space-y-1" htmlFor={id}>
    <span className="ml-1 text-[10px] font-black uppercase tracking-widest text-gray-500">
      {label}
    </span>
    <select
      id={id}
      value={value}
      required={required}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-xl border border-white/10 bg-[#0a0a0a] p-3 text-white transition-all focus:border-[#10b981] focus:outline-none"
    >
      {children}
    </select>
  </label>
);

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
  const initialFormatId = album.format?.id || "";
  const initialVariantId = album.vinylVariant?.id || "";
  const initialGenreId = album.genres?.[0]?.id || "";
  const initialStyleId = album.styles?.[0]?.id || "";
  const initialStyleIds = (album.styles ?? []).map((s) => s.id);

  const [form, setForm] = useState<EditFormState>({
    title: album.title || "",
    artist: album.artist || "",
    year: album.releaseDate != null ? String(album.releaseDate) : "",
    releaseMonth: album.releaseMonth != null ? String(album.releaseMonth) : "",
    releaseDay: album.releaseDay != null ? String(album.releaseDay) : "",
    coverUrl: album.coverUrl || "",
    color: album.color || "",
    editionSize: album.editionSize != null ? String(album.editionSize) : "",
    barCode: album.barCode || "",
    trackCount: album.trackCount != null ? String(album.trackCount) : "",
    diskNumber: album.diskNumber != null ? String(album.diskNumber) : "",
    formatId: initialFormatId,
    variantId: initialVariantId,
    genreId: initialGenreId,
    styleId: initialStyleId,
    styleIds: initialStyleIds,
  });
  // Listes déroulantes : les mêmes métadonnées que la modale de création.
  const [meta, setMeta] = useState<AllMetadata | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const { onError, onSuccess } = useToast();
  const modalRef = useRef<HTMLDivElement>(null);
  useModalA11y(modalRef, onClose, true);

  useEffect(() => {
    let cancelled = false;
    void api
      .get<AllMetadata>("/metadatas")
      .then((response) => {
        if (!cancelled) setMeta(response.data);
      })
      .catch((error) => console.error("Erreur Métadonnées:", error));
    return () => {
      cancelled = true;
    };
  }, []);

  const handleChange = (key: keyof EditFormState, value: string) =>
    setForm((prev) => {
      if (key !== "genreId") return { ...prev, [key]: value };
      // Un changement de genre invalide les styles cochés hors genre.
      const keptStyleIds = prev.styleIds.filter((id) => {
        const s = meta?.styles?.find((style) => style.id === id);
        return s && (!s.genreId || s.genreId === value);
      });
      return {
        ...prev,
        genreId: value,
        styleIds: keptStyleIds,
        styleId: keptStyleIds[0] ?? "",
      };
    });

  const availableStyles = form.genreId
    ? (meta?.styles ?? []).filter(
        (style) =>
          style.genreId === form.genreId || form.styleIds.includes(style.id),
      )
    : [];

  const toggleStyle = (id: string) =>
    setForm((prev) => {
      const styleIds = prev.styleIds.includes(id)
        ? prev.styleIds.filter((s) => s !== id)
        : [...prev.styleIds, id];
      return { ...prev, styleIds, styleId: styleIds[0] ?? "" };
    });

  const parseCount = (value: string, label: string): number | null | undefined => {
    if (value.trim() === "") return null;
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 0) {
      onError(`${label} doit être un entier positif.`);
      return undefined;
    }
    return parsed;
  };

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

    const trackCount = parseCount(form.trackCount, "Le nombre de pistes");
    if (trackCount === undefined) return;
    const diskNumber = parseCount(form.diskNumber, "Le nombre de disques");
    if (diskNumber === undefined) return;

    if (!form.formatId) {
      onError("Le format est obligatoire.");
      return;
    }

    if (form.releaseDay.trim() !== "" && form.releaseMonth.trim() === "") {
      onError("Le jour de sortie nécessite un mois.");
      return;
    }

    setIsSaving(true);
    try {
      const payload: Record<string, unknown> = {
        title: form.title.trim(),
        artist: form.artist.trim(),
        year: form.year ? Number(form.year) : null,
        // Sans année, pas de précision (l'API efface mois/jour avec l'année).
        releaseMonth: form.year && form.releaseMonth ? Number(form.releaseMonth) : null,
        releaseDay: form.year && form.releaseDay ? Number(form.releaseDay) : null,
        coverUrl: form.coverUrl.trim() || null,
        color: form.color.trim() || null,
        editionSize,
        barCode: form.barCode.trim() || null,
        trackCount,
        diskNumber,
      };

      // Relations : on n'envoie que ce qui a changé (l'API remplace alors
      // la valeur ; absent = inchangé).
      if (form.formatId !== initialFormatId) payload.formatId = form.formatId;
      if (form.variantId !== initialVariantId)
        payload.vinylVariantId = form.variantId || null;
      if (form.genreId !== initialGenreId)
        payload.genreId = form.genreId || null;
      if (form.styleIds.join(",") !== initialStyleIds.join(","))
        payload.styleIds = form.styleIds;

      await api.put(`/albums/${album.id}`, payload);
      onSuccess("Album mis à jour");
      onClose();
      await onSaved();
    } catch (error) {
      console.error(error);
      const apiMessage = (
        error as { response?: { data?: { message?: string } } }
      )?.response?.data?.message;
      onError(apiMessage || "Erreur lors de la mise à jour de l'album");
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
          <label className="space-y-1 sm:col-span-2">
            <span className="ml-1 text-[10px] font-black uppercase tracking-widest text-gray-500">
              Date de sortie complète (optionnel)
            </span>
            <input
              type="date"
              value={toDateInputValue(form.year, form.releaseMonth, form.releaseDay)}
              onChange={(e) => {
                const parsed = parseDateInputValue(e.target.value);
                // Choisir une date remplit aussi l'année ; effacer le
                // calendrier ne retire que mois/jour (année conservée).
                if (parsed.year) handleChange("year", parsed.year);
                handleChange("releaseMonth", parsed.releaseMonth);
                handleChange("releaseDay", parsed.releaseDay);
              }}
              className={`${fieldClass} [color-scheme:dark]`}
            />
            <span className="text-[10px] text-gray-500 ml-1">
              Laissez vide si vous ne connaissez que l'année.
            </span>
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

        {/* Fiche technique : les mêmes champs qu'à la création. */}
        <label className="block space-y-1">
          <span className="ml-1 text-[10px] font-black uppercase tracking-widest text-gray-500">
            Code barre
          </span>
          <input
            type="text"
            value={form.barCode}
            onChange={(e) => handleChange("barCode", e.target.value)}
            placeholder="Ex : 0191400012345"
            className={fieldClass}
          />
        </label>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="ml-1 text-[10px] font-black uppercase tracking-widest text-gray-500">
              Pistes
            </span>
            <input
              type="number"
              min="0"
              value={form.trackCount}
              onChange={(e) => handleChange("trackCount", e.target.value)}
              className={fieldClass}
            />
          </label>
          <label className="space-y-1">
            <span className="ml-1 text-[10px] font-black uppercase tracking-widest text-gray-500">
              Disques
            </span>
            <input
              type="number"
              min="0"
              value={form.diskNumber}
              onChange={(e) => handleChange("diskNumber", e.target.value)}
              className={fieldClass}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField id="edit-format" label="Format" value={form.formatId} onChange={(v) => handleChange("formatId", v)} required>
            <option value="">-- Format --</option>
            {meta?.formats?.map((f: MetadataItem) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </SelectField>
          <SelectField id="edit-variant" label="Variante" value={form.variantId} onChange={(v) => handleChange("variantId", v)}>
            <option value="">-- Variante --</option>
            {meta?.variants?.map((v: MetadataItem) => (
              <option key={v.id} value={v.id}>
                {v.nameFR || v.nameEN || v.name}
              </option>
            ))}
          </SelectField>
          <SelectField id="edit-genre" label="Genre" value={form.genreId} onChange={(v) => handleChange("genreId", v)}>
            <option value="">-- Genre --</option>
            {meta?.genres?.map((g: MetadataItem) => (
              <option key={g.id} value={g.id}>
                {g.nameFR || g.name}
              </option>
            ))}
          </SelectField>
          <div className="space-y-1 sm:col-span-2">
            <span className="ml-1 text-[10px] font-black uppercase tracking-widest text-gray-500">
              Styles (plusieurs possibles)
            </span>
            {availableStyles.length ? (
              <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/10 bg-[#0a0a0a] p-3 max-h-36 overflow-y-auto">
                {availableStyles.map((s: MetadataItem) => {
                  const checked = form.styleIds.includes(s.id);
                  return (
                    <label
                      key={s.id}
                      className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors ${
                        checked
                          ? "border-[#10b981]/60 bg-[#10b981]/15 text-white"
                          : "border-white/10 text-gray-400 hover:border-white/30"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleStyle(s.id)}
                        className="accent-[#10b981]"
                      />
                      {s.nameFR || s.name}
                    </label>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-xl border border-white/10 bg-[#0a0a0a] p-3 text-sm text-gray-500">
                {form.genreId ? "Aucun style pour ce genre." : "-- Genre d'abord --"}
              </p>
            )}
          </div>
        </div>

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
