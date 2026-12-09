import { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import {
  IoCloseOutline,
  IoCreateOutline,
  IoPricetagsOutline,
  IoTrashOutline,
  IoWarningOutline,
} from "react-icons/io5";

import api from "../../lib/axios";
import useToast from "../../hooks/useToast";
import { useModalA11y } from "../../hooks/useModalA11y";
import type { MetadataBuckets, MetadataEntry } from "../../types/admin";

type MetadataKind = keyof MetadataBuckets;

interface FieldDef {
  key: string;
  label: string;
  type?: "text" | "textarea" | "select";
  required?: boolean;
  placeholder?: string;
}

interface KindConfig {
  label: string;
  endpoint: string;
  fields: FieldDef[];
  title: (item: MetadataEntry) => string;
  subtitle?: (item: MetadataEntry) => string;
}

const KINDS: MetadataKind[] = ["genres", "styles", "conditions", "formats", "variants"];

const CONFIG: Record<MetadataKind, KindConfig> = {
  genres: {
    label: "Genres",
    endpoint: "genres",
    fields: [{ key: "name", label: "Nom", required: true, placeholder: "Ex : Rock" }],
    title: (item) => item.name || "Genre",
    subtitle: (item) => `${item.styles?.length ?? 0} style(s)`,
  },
  styles: {
    label: "Styles",
    endpoint: "styles",
    fields: [
      { key: "name", label: "Nom", required: true, placeholder: "Ex : Punk" },
      { key: "genreId", label: "Genre", type: "select", required: true },
    ],
    title: (item) => item.name || "Style",
    subtitle: (item) => item.genre?.name || "",
  },
  conditions: {
    label: "États",
    endpoint: "conditions",
    fields: [
      { key: "nameEN", label: "Nom (EN)", required: true, placeholder: "Ex : Mint (M)" },
      { key: "nameFR", label: "Nom (FR)", placeholder: "Ex : Neuf" },
    ],
    title: (item) => item.nameEN || "État",
    subtitle: (item) => item.nameFR || "",
  },
  formats: {
    label: "Formats",
    endpoint: "formats",
    fields: [
      { key: "name", label: "Nom", required: true, placeholder: 'Ex : LP 12"' },
      { key: "speed", label: "Vitesse (RPM)", placeholder: "Ex : 33" },
      { key: "description", label: "Description", type: "textarea" },
    ],
    title: (item) => item.name || "Format",
    subtitle: (item) =>
      [item.speed ? `${item.speed} RPM` : "", item.description].filter(Boolean).join(" · "),
  },
  variants: {
    label: "Variantes",
    endpoint: "variants",
    fields: [
      { key: "nameEN", label: "Nom (EN)", required: true, placeholder: "Ex : Picture Disc" },
      { key: "nameFR", label: "Nom (FR)", placeholder: "Ex : Disque illustré" },
    ],
    title: (item) => item.nameEN || "Variante",
    subtitle: (item) => item.nameFR || "",
  },
};

const AdminMetadata = () => {
  const [kind, setKind] = useState<MetadataKind>("genres");
  const [buckets, setBuckets] = useState<MetadataBuckets | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<MetadataEntry | null>(null);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [entryToDelete, setEntryToDelete] = useState<MetadataEntry | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const { onError, onSuccess } = useToast();
  const formModalRef = useRef<HTMLDivElement>(null);
  const deleteModalRef = useRef<HTMLDivElement>(null);

  useModalA11y(formModalRef, () => setFormOpen(false), formOpen);
  useModalA11y(
    deleteModalRef,
    () => setEntryToDelete(null),
    Boolean(entryToDelete),
  );

  const config = CONFIG[kind];

  const fetchMetadata = async () => {
    try {
      const response = await api.get<MetadataBuckets>("/metadatas");
      setBuckets(response.data);
    } catch (error) {
      console.error(error);
      onError("Impossible de charger les métadonnées");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchMetadata();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const genreOptions = useMemo(
    () =>
      (buckets?.genres || []).map((genre) => ({
        value: genre.id,
        label: genre.name || "Genre sans nom",
      })),
    [buckets],
  );

  const entries = buckets?.[kind] || [];

  const getSubtitle = (entry: MetadataEntry): string => {
    if (kind === "styles") {
      return genreOptions.find((option) => option.value === entry.genreId)?.label || "";
    }
    return config.subtitle?.(entry) || "";
  };

  const openCreate = () => {
    setEditingEntry(null);
    setFormValues({});
    setFormOpen(true);
  };

  const openEdit = (entry: MetadataEntry) => {
    setEditingEntry(entry);
    const values: Record<string, string> = {};
    for (const field of config.fields) {
      const value = (entry as unknown as Record<string, unknown>)[field.key];
      values[field.key] = value != null ? String(value) : "";
    }
    setFormValues(values);
    setFormOpen(true);
  };

  const submitForm = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();

    const payload: Record<string, string | null> = {};
    for (const field of config.fields) {
      const raw = (formValues[field.key] || "").trim();
      if (field.required && !raw) {
        onError(`${field.label} est requis.`);
        return;
      }
      payload[field.key] = raw === "" ? null : raw;
    }

    setIsSaving(true);
    try {
      if (editingEntry) {
        await api.put(`/${config.endpoint}/${editingEntry.id}`, payload);
        onSuccess("Élément mis à jour");
      } else {
        await api.post(`/${config.endpoint}`, payload);
        onSuccess("Élément ajouté");
      }
      setFormOpen(false);
      setEditingEntry(null);
      await fetchMetadata();
    } catch (error) {
      if (axios.isAxiosError(error)) {
        onError(error.response?.data?.message || "Une erreur est survenue");
      } else {
        onError("Une erreur est survenue");
      }
    } finally {
      setIsSaving(false);
    }
  };

  const submitDelete = async () => {
    if (!entryToDelete) return;
    try {
      await api.delete(`/${config.endpoint}/${entryToDelete.id}`);
      onSuccess("Élément supprimé");
      setEntryToDelete(null);
      await fetchMetadata();
    } catch (error) {
      if (axios.isAxiosError(error)) {
        onError(error.response?.data?.message || "Suppression impossible");
      } else {
        onError("Suppression impossible");
      }
      setEntryToDelete(null);
    }
  };

  const fieldClass =
    "w-full rounded-xl border border-white/10 bg-[#0a0a0a] p-3 text-white transition-all focus:border-[#10b981] focus:outline-none";

  return (
    <section className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="flex items-center gap-2 px-2 text-xl font-semibold text-white">
          <IoPricetagsOutline className="text-[#10b981]" size={20} aria-hidden /> Métadonnées
        </h2>
        <button
          type="button"
          onClick={openCreate}
          className="rounded-xl bg-[#10b981] px-4 py-2.5 text-sm font-bold text-gray-950 transition-colors hover:bg-amber-400"
        >
          + Ajouter
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {KINDS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setKind(item)}
            className={`rounded-full px-4 py-2 text-xs font-bold transition-colors ${
              kind === item
                ? "bg-[#10b981] text-gray-950"
                : "border border-white/10 bg-white/5 text-gray-300 hover:text-white"
            }`}
          >
            {CONFIG[item].label}
            <span className="ml-2 opacity-70">{buckets?.[item]?.length ?? 0}</span>
          </button>
        ))}
      </div>

      {isLoading ? (
        <p role="status" className="animate-pulse py-10 text-center text-[#10b981]">Chargement des référentiels...</p>
      ) : entries.length === 0 ? (
        <p className="py-10 text-center text-gray-500 italic">Aucun élément dans {config.label.toLowerCase()}.</p>
      ) : (
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0a0a0a] p-3"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-white">{config.title(entry)}</p>
                {getSubtitle(entry) && (
                  <p className="truncate text-xs text-gray-500">{getSubtitle(entry)}</p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => openEdit(entry)}
                  title="Modifier"
                  aria-label={`Modifier ${config.title(entry)}`}
                  className="rounded-lg p-2 text-[#10b981] transition-colors hover:bg-[#10b981]/10"
                >
                  <IoCreateOutline size={17} aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => setEntryToDelete(entry)}
                  title="Supprimer"
                  aria-label={`Supprimer ${config.title(entry)}`}
                  className="rounded-lg p-2 text-red-500 transition-colors hover:bg-red-500/10"
                >
                  <IoTrashOutline size={17} aria-hidden />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {formOpen && (
        <div
          ref={formModalRef}
          role="dialog"
          aria-modal="true"
          aria-label="Formulaire de métadonnée"
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={submitForm}
            className="my-8 w-full max-w-md space-y-5 rounded-2xl border border-white/10 bg-[#18181b] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <h3 className="text-lg font-bold text-white">
                {editingEntry ? "Modifier" : "Ajouter"} · {config.label}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="text-gray-400 transition-colors hover:text-white"
                aria-label="Fermer"
              >
                <IoCloseOutline size={24} aria-hidden />
              </button>
            </div>

            {config.fields.map((field) => (
              <label key={field.key} className="block space-y-1">
                <span className="ml-1 text-[10px] font-black uppercase tracking-widest text-gray-500">
                  {field.label}
                  {field.required ? " *" : ""}
                </span>
                {field.type === "select" ? (
                  <select
                    value={formValues[field.key] || ""}
                    onChange={(e) =>
                      setFormValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    className={fieldClass}
                  >
                    <option value="">-- Choisir --</option>
                    {genreOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                ) : field.type === "textarea" ? (
                  <textarea
                    rows={3}
                    value={formValues[field.key] || ""}
                    onChange={(e) =>
                      setFormValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    placeholder={field.placeholder}
                    className={`${fieldClass} resize-y`}
                  />
                ) : (
                  <input
                    type="text"
                    value={formValues[field.key] || ""}
                    onChange={(e) =>
                      setFormValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    placeholder={field.placeholder}
                    className={fieldClass}
                  />
                )}
              </label>
            ))}

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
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

      {entryToDelete && (
        <div
          ref={deleteModalRef}
          role="dialog"
          aria-modal="true"
          aria-label="Supprimer la métadonnée"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-white/10 bg-[#18181b] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 p-5">
              <h3 className="flex items-center gap-2 text-lg font-bold text-white">
                <IoWarningOutline className="text-red-500" size={20} aria-hidden /> Supprimer ?
              </h3>
              <button
                type="button"
                onClick={() => setEntryToDelete(null)}
                className="text-gray-400 transition-colors hover:text-white"
                aria-label="Fermer"
              >
                <IoCloseOutline size={24} aria-hidden />
              </button>
            </div>
            <div className="space-y-5 p-6">
              <p className="text-sm text-gray-300">
                Supprimer <span className="font-bold text-white">{config.title(entryToDelete)}</span> ?
                Si l'élément est encore utilisé par des albums, la suppression sera refusée.
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setEntryToDelete(null)}
                  className="flex-1 rounded-xl bg-gray-700 px-4 py-3 font-bold text-white transition-colors hover:bg-gray-600"
                >
                  Annuler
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

export default AdminMetadata;
