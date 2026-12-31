import { useEffect, useRef, useState, type ChangeEvent } from "react";
import type { ModaleProps } from "../../types/modale";
import type { MetadataItem } from "../../types/album";
import type {
  DiscogsEditionInfo,
  DiscogsFormat,
  DiscogsRelease,
  DiscogsSearchResult,
} from "../../types/discogs";
import api from "../../lib/axios";
import {
  formatReleaseDate,
  parseDateInputValue,
  parseDiscogsReleased,
  toDateInputValue,
} from "../../lib/releaseDate";
import { useBarcodeScanner } from "../../hooks/useBarcodeScanner";
import { useModalA11y } from "../../hooks/useModalA11y";

const proxiedImage = (url?: string) =>
  url
    ? `${import.meta.env.VITE_BACKEND_URL_DEV}/discogs/image?url=${encodeURIComponent(url)}`
    : "";

// Couleur de l'édition renvoyée par /discogs/editions (anglais, ex. « Blue »
// détecté dans les formats de la release) → libellé FR + pastille CSS.
const EDITION_COLORS_FR: Record<string, string> = {
  black: "Noir",
  white: "Blanc",
  red: "Rouge",
  blue: "Bleu",
  green: "Vert",
  yellow: "Jaune",
  orange: "Orange",
  purple: "Violet",
  pink: "Rose",
  gold: "Doré",
  silver: "Argenté",
  grey: "Gris",
  gray: "Gris",
  brown: "Marron",
  clear: "Transparent",
  transparent: "Transparent",
  translucent: "Translucide",
  opaque: "Opaque",
  turquoise: "Turquoise",
  violet: "Violet",
  maroon: "Bordeaux",
  beige: "Beige",
  cream: "Crème",
  ivory: "Ivoire",
  teal: "Turquoise",
  magenta: "Magenta",
  lavender: "Lavande",
  multicolor: "Multicolore",
};

const EDITION_COLORS_CSS: Record<string, string> = {
  black: "#171717",
  white: "#f5f5f5",
  red: "#dc2626",
  blue: "#2563eb",
  green: "#16a34a",
  yellow: "#eab308",
  orange: "#ea580c",
  purple: "#9333ea",
  pink: "#ec4899",
  gold: "#d4af37",
  silver: "#c0c0c0",
  grey: "#6b7280",
  gray: "#6b7280",
  brown: "#92400e",
  clear: "#e5e7eb",
  transparent: "#e5e7eb",
  translucent: "#d1d5db",
  opaque: "#374151",
  turquoise: "#14b8a6",
  violet: "#7c3aed",
  maroon: "#7f1d1d",
  beige: "#d6c7a8",
  cream: "#fef3c7",
  ivory: "#fffff0",
  teal: "#0d9488",
  magenta: "#d946ef",
  lavender: "#c4b5fd",
  multicolor: "#a855f7",
};

const editionColorLabel = (color?: string) =>
  color ? EDITION_COLORS_FR[color.toLowerCase()] || color : "";

const editionColorCss = (color?: string) =>
  color ? EDITION_COLORS_CSS[color.toLowerCase()] || "#9ca3af" : "#9ca3af";

const normalize = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const GENRE_ALIASES: Record<string, string> = {
  rock: "rock",
  pop: "pop",
  jazz: "jazz",
  "hip hop": "hip-hop",
  electronic: "electronic",
  blues: "blues",
  classical: "classical",
  reggae: "reggae",
  soul: "soul",
  funk: "funk",
  disco: "disco",
};

const COLOR_WORDS = [
  "black", "white", "red", "blue", "green", "yellow", "orange", "purple",
  "pink", "gold", "silver", "grey", "gray", "brown", "clear", "transparent",
  "translucent", "opaque", "turquoise", "violet", "maroon", "beige", "cream",
];

const getDiscogsVinylFormat = (release: DiscogsRelease) =>
  (release.formats || []).find((format: DiscogsFormat) =>
    normalize(format.name || "").includes("vinyl"),
  ) || release.formats?.[0] || {};

const matchDiscogsFormat = (
  release: DiscogsRelease,
  formats: MetadataItem[] = [],
) => {
  const discogsFormat = getDiscogsVinylFormat(release);
  const descriptions: string[] = discogsFormat.descriptions || [];
  const haystack = normalize(
    [discogsFormat.name, discogsFormat.text, ...descriptions]
      .filter(Boolean)
      .join(" "),
  );

  const isMaxi = /\bmaxi\b/.test(haystack);
  const isEp = /\bep\b/.test(haystack);
  const isSingle = /\bsingle\b/.test(haystack);
  const type = isMaxi ? "maxi" : isEp ? "ep" : isSingle ? "single" : "lp";

  if (/\b78\b/.test(haystack)) {
    const found78 = formats.find((format) =>
      normalize(format.name || "").includes("78"),
    );
    if (found78) return found78.id;
  }

  const sizeMatch = haystack.match(/\b(12|10|7)\b/);
  const size = sizeMatch
    ? sizeMatch[1]
    : type === "single"
      ? "7"
      : type === "ep"
        ? "10"
        : "12";

  const scored = formats.map((format) => {
    const name = normalize(format.name || "");
    let score = 0;
    if (name.split(" ").includes(size)) score += 4;
    if (name.includes(type)) score += 3;
    if (type === "lp" && !/(single|ep|maxi)/.test(name)) score += 1;
    return { id: format.id, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0]?.score > 0 ? scored[0].id : "";
};

const matchDiscogsVariant = (
  release: DiscogsRelease,
  variants: MetadataItem[] = [],
) => {
  const discogsFormat = getDiscogsVinylFormat(release);
  const haystack = normalize(
    [discogsFormat.text, ...(discogsFormat.descriptions || []), release.notes]
      .filter(Boolean)
      .join(" "),
  );

  const found = variants.find((variant) => {
    const name = normalize(variant.nameEN || variant.name || "");
    if (!name || name === "black") return false;
    if (name === "picture disc") return haystack.includes("picture");
    return haystack.includes(name);
  });

  return found?.id || "";
};

const hasColorWord = (value: string) => {
  const normalized = normalize(value);
  return COLOR_WORDS.some((word) =>
    new RegExp(`\\b${word}\\b`).test(normalized),
  );
};

const findDiscogsColor = (release: DiscogsRelease) => {
  const discogsFormat = getDiscogsVinylFormat(release);
  const candidates = [
    discogsFormat.text,
    ...(discogsFormat.descriptions || []),
  ]
    .filter((value): value is string => Boolean(value))
    .map((value) => value.trim())
    .filter(Boolean);

  const text = candidates[0];
  if (text && hasColorWord(text)) return text;

  const colorLabels = [...new Set(candidates.filter(hasColorWord))];
  return colorLabels.join(", ");
};

const matchDiscogsGenre = (
  release: DiscogsRelease,
  genres: MetadataItem[] = [],
) => {
  const discogsGenres = (release.genres || []).map(normalize);
  const discogsStyles = (release.styles || []).map(normalize).join(" ");
  const discogsStyleSet = new Set((release.styles || []).map(normalize));

  // Discogs liste ses genres dans un ordre arbitraire (« Electronic,
  // Rock, Folk… » pour Alba) : prendre le premier match donnait
  // Electronic. On choisit plutôt le genre dont les mots-clés
  // correspondent le mieux aux styles de la release (Folk/Folk Rock
  // → Rock plutôt qu'Ambient → Electronic) ; à égalité, l'ordre
  // Discogs décide. (Pas les styles de notre taxonomie : ils peuvent
  // être rattachés au mauvais genre, ex. « folk » sous Electronic.)
  const GENRE_KEYWORDS: Record<string, string[]> = {
    rock: ["folk", "rock", "metal", "punk", "indie", "grunge", "hardcore", "blues", "shoegaze"],
    electronic: ["house", "techno", "trance", "electro", "downtempo", "ambient", "idm", "synth", "breakbeat"],
    jazz: ["jazz", "fusion", "bop", "swing"],
    classical: ["classical", "orchestral", "baroque"],
    hiphop: ["hip hop", "rap", "trap"],
  };
  let best: { id: string; score: number } | null = null;
  for (const discogsGenre of discogsGenres) {
    let target = GENRE_ALIASES[discogsGenre];
    if (discogsGenre === "funk soul") {
      target = discogsStyles.includes("funk")
        ? "funk"
        : discogsStyles.includes("disco")
          ? "disco"
          : "soul";
    }
    if (!target) continue;
    const targetName = normalize(target);
    const found = genres.find(
      (genre) =>
        normalize(genre.name || "") === targetName ||
        normalize(genre.nameFR || "") === targetName,
    );
    if (!found) continue;
    const keywords = GENRE_KEYWORDS[targetName] || [targetName];
    const score = [...discogsStyleSet].filter((style) =>
      keywords.some((k) => style.includes(k)),
    ).length;
    if (!best || score > best.score) best = { id: found.id, score };
  }

  return best?.id || "";
};

const matchDiscogsStyle = (
  release: DiscogsRelease,
  styles: MetadataItem[] = [],
) => {
  const discogsStyles = (release.styles || []).map(normalize);
  if (!discogsStyles.length) return "";

  for (const discogsStyle of discogsStyles) {
    const exact = styles.find(
      (style) =>
        normalize(style.name || style.nameEN || style.nameFR || "") === discogsStyle,
    );
    if (exact) return exact.id;
  }

  for (const discogsStyle of discogsStyles) {
    const fuzzy = styles.find((style) => {
      const name = normalize(style.name || style.nameEN || style.nameFR || "");
      return name && (discogsStyle.includes(name) || name.includes(discogsStyle));
    });
    if (fuzzy) return fuzzy.id;
  }

  return "";
};

// Tous les styles Discogs ayant une correspondance exacte dans notre
// taxonomie (ex. « Post-Metal » + « Progressive Metal »). Si aucun exact,
// repli sur l'unique fuzzy de matchDiscogsStyle (comportement historique).
const matchDiscogsStyles = (
  release: DiscogsRelease,
  styles: MetadataItem[] = [],
): string[] => {
  const discogsStyles = (release.styles || []).map(normalize);
  const exactIds = discogsStyles
    .map((discogsStyle) =>
      styles.find(
        (style) =>
          normalize(style.name || style.nameEN || style.nameFR || "") === discogsStyle,
      )?.id,
    )
    .filter((id): id is string => Boolean(id));
  if (exactIds.length) return [...new Set(exactIds)];
  const fuzzy = matchDiscogsStyle(release, styles);
  return fuzzy ? [fuzzy] : [];
};

const Modale = ({
  submitNewAlbum,
  album,
  changeDataAlbum,
  setAlbum,
  allMetadata,
  setModaleAddNewAlbum,
  addAlbumToCollection,
  setAddAlbumToCollection,
  isCollectionContext = false,
}: ModaleProps) => {
  const [discogsQuery, setDiscogsQuery] = useState("");
  const [discogsResults, setDiscogsResults] = useState<DiscogsSearchResult[]>([]);
  const [isSearchingDiscogs, setIsSearchingDiscogs] = useState(false);
  const [discogsPage, setDiscogsPage] = useState(1);
  const [discogsTotalPages, setDiscogsTotalPages] = useState(1);
  const [discogsTotalItems, setDiscogsTotalItems] = useState(0);
  // Résultat Discogs cliqué : bordure colorée tant que la release se charge,
  // surtout visible sur mobile où le tap n'a aucun feedback au survol.
  const [selectedDiscogsId, setSelectedDiscogsId] = useState<number | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  // Recherche Discogs annulable : modifier le texte ou relancer « Chercher »
  // annule la requête en cours (AbortController) pour que ses résultats ne
  // puissent pas écraser ceux de la nouvelle recherche.
  const discogsSearchControllerRef = useRef<AbortController | null>(null);

  // ── Doublon en base : simple phrase d'avertissement (non bloquante) ──
  // Si un album du même artiste+titre (ou même id Discogs) existe déjà,
  // on l'indique sous le scanner — l'ajout reste toujours possible,
  // par exemple pour une autre édition ou un autre exemplaire.
  const [duplicateAlbum, setDuplicateAlbum] = useState<{ title: string; artist: string } | null>(null);

  useEffect(() => {
    const title = album.title?.trim();
    const artist = album.artist?.trim();
    if (!title || !artist) {
      const timer = setTimeout(() => setDuplicateAlbum(null), 0);
      return () => clearTimeout(timer);
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await api.get("/albums", {
          params: { artist, title, take: 5 },
        });
        const matches: Array<{ title: string; artist: string; discogsId?: number | null }> = res.data || [];
        // Correspondance exacte si id Discogs connu des deux côtés,
        // sinon artiste+titre (égalité insensible à la casse côté API).
        const found = album.discogsId
          ? matches.find((m) => m.discogsId != null && String(m.discogsId) === String(album.discogsId))
          : matches[0];
        if (!cancelled) setDuplicateAlbum(found ? { title: found.title, artist: found.artist } : null);
      } catch {
        if (!cancelled) setDuplicateAlbum(null);
      }
    }, 600);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [album.title, album.artist, album.discogsId]);

  useModalA11y(modalRef, () => setModaleAddNewAlbum(false));

  // Fermeture de la modale : annuler toute recherche Discogs en cours.
  useEffect(() => () => discogsSearchControllerRef.current?.abort(), []);

  // 50 résultats par page (plafond Discogs = 100) + pagination serveur.
  // Filtre "Vinyl" toujours actif : ne affiche que les vinyles, sans bouton.
  // Les résultats s'affichent immédiatement (1 requête), puis les 10
  // premiers sont enrichis en arrière-plan via /discogs/editions
  // (couleur + détails d'édition, ex. « Bleu · Limited Edition ») :
  // jamais bloquant, échec silencieux, fusion par id — si l'utilisateur a
  // changé de page entre-temps, les ids ne correspondent plus et rien
  // n'est appliqué aux nouvelles cartes. Côté serveur, les releases sont
  // cachées 1 h et les appels Discogs espacés (quota partagé protégé).
  const enrichWithEditions = async (results: DiscogsSearchResult[], signal?: AbortSignal) => {
    const ids = results
      .slice(0, 10)
      .map((result) => result.id)
      .filter(Boolean);
    if (!ids.length) return;
    try {
      const res = await api.get("/discogs/editions", {
        params: { ids: ids.join(",") },
        signal,
      });
      const editions: DiscogsEditionInfo[] = res.data?.editions || [];
      if (!editions.length) return;
      const byId = new Map(editions.map((edition) => [String(edition.id), edition]));
      setDiscogsResults((prev) =>
        prev.map((item) => {
          const editionInfo = byId.get(String(item.id));
          return editionInfo ? { ...item, editionInfo } : item;
        }),
      );
    } catch {
      // Silencieux : les cartes gardent les infos de la recherche simple.
    }
  };

  const cancelDiscogsSearch = () => {
    discogsSearchControllerRef.current?.abort();
    discogsSearchControllerRef.current = null;
    setIsSearchingDiscogs(false);
  };

  const handleDiscogsSearch = async (page = 1) => {
    if (!discogsQuery.trim()) return;
    // Nouvelle recherche = annulation de la précédente (si elle tourne).
    discogsSearchControllerRef.current?.abort();
    const controller = new AbortController();
    discogsSearchControllerRef.current = controller;
    setSelectedDiscogsId(null);
    setIsSearchingDiscogs(true);
    try {
      const res = await api.get("/discogs/search", {
        params: {
          q: discogsQuery.trim(),
          type: "release",
          page,
          per_page: 50,
          format: "Vinyl",
        },
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      const results: DiscogsSearchResult[] = res.data.results || [];
      const pagination = res.data.pagination || {};
      setDiscogsResults(results);
      void enrichWithEditions(results, controller.signal);
      setDiscogsPage(pagination.page || page);
      setDiscogsTotalPages(pagination.pages || 1);
      setDiscogsTotalItems(typeof pagination.items === "number" ? pagination.items : results.length);
    } catch (err) {
      // Requête annulée (nouvelle frappe / nouvelle recherche) : rien à
      // signaler, l'état est géré par la recherche qui la remplace.
      if (controller.signal.aborted || (err as { code?: string })?.code === "ERR_CANCELED") return;
      console.error("Erreur recherche Discogs:", err);
    } finally {
      // Seule la recherche la plus récente débloque le bouton.
      if (discogsSearchControllerRef.current === controller) {
        discogsSearchControllerRef.current = null;
        setIsSearchingDiscogs(false);
      }
    }
  };

  const handleSelectDiscogsRelease = async (releaseId: number) => {
    setSelectedDiscogsId(releaseId);
    try {
      setIsSearchingDiscogs(true);
      const res = await api.get(`/discogs/releases/${releaseId}`);
      const release: DiscogsRelease = res.data;

      const artistName = release.artists
        ? release.artists.map((a) => a.name.replace(/\s\(\d+\)$/, "")).join(", ")
        : "";
      const title = release.title || "";
      const year = release.year ? String(release.year) : "";
      // Précision Discogs (`released`) : mois/jour quand ils sont connus.
      const { releaseMonth, releaseDay } = parseDiscogsReleased(release.released);
      const coverUrl = release.images?.[0]?.uri || release.thumb || "";
      const trackCount = release.tracklist?.filter(
        (track) => track.type_ !== "heading",
      ).length;

      const barcode =
        release.identifiers?.find(
          (identifier) =>
            normalize(identifier.type || "") === "barcode" &&
            identifier.value &&
            normalize(identifier.value) !== "none",
        )?.value || "";

      const vinylFormats = (release.formats || []).filter((item) =>
        normalize(item.name || "").includes("vinyl"),
      );
      const diskCount = vinylFormats.reduce(
        (total: number, item) => total + (Number(item.qty) || 1),
        0,
      );

      const formatId = matchDiscogsFormat(release, allMetadata?.formats || []);
      const variantId = matchDiscogsVariant(release, allMetadata?.variants || []);
      const color = findDiscogsColor(release);
      const genreId = matchDiscogsGenre(release, allMetadata?.genres || []);

      const genreStyles =
        allMetadata?.genres?.find((genre) => genre.id === genreId)?.styles ||
        allMetadata?.styles?.filter((style) => style.genreId === genreId) ||
        [];
      const styleIds = matchDiscogsStyles(release, genreStyles);
      const styleId = styleIds[0] || "";

      if (setAlbum) {
        setAlbum((prev) => ({
          ...prev,
          title,
          artist: artistName,
          year,
          releaseMonth,
          releaseDay,
          coverUrl,
          barCode: barcode || prev.barCode,
          discogsId: releaseId,
          trackCount: trackCount ? String(trackCount) : prev.trackCount,
          diskCount: diskCount ? String(diskCount) : prev.diskCount,
          formatId: formatId || prev.formatId,
          variantId: variantId || prev.variantId,
          color: color || prev.color,
          genreId: genreId || prev.genreId,
          styleId: styleId || "",
          styleIds,
          // Noms bruts Discogs : le serveur créera les styles manquants.
          discogsStyleNames: release.styles || [],
        }));
      }
    } catch (err) {
      console.error("Erreur chargement release Discogs:", err);
    } finally {
      setIsSearchingDiscogs(false);
      setSelectedDiscogsId(null);
      setDiscogsResults([]);
      setDiscogsQuery("");
    }
  };

  const { start: startBarcodeScanner, stop: stopBarcodeScanner, isScanning: isScanningBarcode } =
    useBarcodeScanner(async (code: string) => {
        try {
          const res = await api.get(
            `/discogs/search?q=${encodeURIComponent(code)}&type=release&per_page=5`,
          );
          const results = res.data.results || [];
          if (results.length) {
            await handleSelectDiscogsRelease(results[0].id);
          }
        } catch (err) {
          console.error("Erreur scan code-barres:", err);
        }
    });

  const toggleBarcodeScanner = async () => {
    if (isScanningBarcode) {
      await stopBarcodeScanner();
    } else {
      await startBarcodeScanner();
    }
  };

  const handleGenreChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const genreId = e.target.value;
    if (setAlbum) {
      setAlbum((prev) => ({ ...prev, genreId, styleId: "" }));
    } else {
      changeDataAlbum(e);
    }
  };

  const selectedGenre = allMetadata?.genres?.find(
    (genre) => genre.id === album.genreId,
  );
  const availableStyles: MetadataItem[] = album.genreId
    ? selectedGenre?.styles?.length
      ? selectedGenre.styles
      : allMetadata?.styles?.filter(
          (style) => style.genreId === album.genreId,
        ) || []
    : [];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-album-title"
        className="bg-white/5 w-full max-w-2xl rounded-2xl border border-white/10 shadow-2xl my-8"
      >
        
        <form onSubmit={submitNewAlbum} className="p-6 space-y-5">
          <h2 id="add-album-title" className="sr-only">Ajouter un vinyle</h2>
          {/* Discogs Auto-fill Widget */}
          <div className="p-4 bg-[#10b981]/10 rounded-xl border border-[#10b981]/30 space-y-3">
            <div className="flex flex-col gap-2">
              <input
                type="text"
                aria-label="Rechercher un album sur Discogs"
                placeholder="Ex: Daft Punk Discovery..."
                value={discogsQuery}
                onChange={(e) => {
                  setDiscogsQuery(e.target.value);
                  // Le texte change : la recherche en cours (ancienne
                  // requête) est annulée et « Chercher » redevient utilisable
                  // pour lancer la nouvelle.
                  if (discogsSearchControllerRef.current) cancelDiscogsSearch();
                }}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleDiscogsSearch(); } }}
                className="flex-1 min-w-0 bg-[#0a0a0a] border border-white/10 rounded-xl p-3 text-white text-sm focus:outline-none focus:border-[#10b981] transition-all"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleDiscogsSearch(1)}
                  disabled={!discogsQuery.trim()}
                  className="flex-1 sm:flex-none px-4 py-3 bg-[#10b981] text-gray-950 font-bold text-sm rounded-xl hover:bg-amber-400 disabled:opacity-50 transition-all"
                >
                  {isSearchingDiscogs ? "..." : "Chercher"}
                </button>
                <button
                  type="button"
                  onClick={toggleBarcodeScanner}
                  disabled={isSearchingDiscogs}
                  className="flex-1 sm:flex-none px-4 py-3 bg-[#0a0a0a] border border-white/10 text-white font-bold text-sm rounded-xl hover:bg-white/10 disabled:opacity-50 transition-all"
                >
                  {isScanningBarcode ? "Arrêter" : "Scanner"}
                </button>
              </div>

            </div>
            <div id="barcode-scanner-reader" className="w-full bg-black rounded-xl" />
            {duplicateAlbum && (
              <p role="alert" className="text-xs text-amber-300">
                ⚠️ Attention : « {duplicateAlbum.title} »
                {duplicateAlbum.artist ? ` de ${duplicateAlbum.artist}` : ""} existe déjà dans la base — vous pouvez quand même l'ajouter (autre édition, autre exemplaire…).
              </p>
            )}
            {discogsResults.length > 0 && (
              <div className="space-y-2">
                {/* Compteur + pagination */}
                <div className="flex items-center justify-between gap-2 px-1">
                  <span aria-live="polite" className="text-[11px] text-gray-400">
                    {discogsTotalItems} résultat{discogsTotalItems > 1 ? "s" : ""}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDiscogsSearch(discogsPage - 1)}
                      disabled={isSearchingDiscogs || discogsPage <= 1}
                      aria-label="Page précédente"
                      className="px-3 py-1 rounded-lg bg-[#0a0a0a] border border-white/10 text-gray-300 text-[11px] font-bold hover:bg-white/10 disabled:opacity-40 transition-all"
                    >
                      ←
                    </button>
                    <span className="text-[11px] text-gray-400 tabular-nums">
                      Page {discogsPage} / {Math.max(discogsTotalPages, 1)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDiscogsSearch(discogsPage + 1)}
                      disabled={isSearchingDiscogs || discogsPage >= discogsTotalPages}
                      aria-label="Page suivante"
                      className="px-3 py-1 rounded-lg bg-[#0a0a0a] border border-white/10 text-gray-300 text-[11px] font-bold hover:bg-white/10 disabled:opacity-40 transition-all"
                    >
                      →
                    </button>
                  </div>
                </div>

                {/* Grille de résultats : grande zone de défilement */}
                <div className="max-h-[55vh] overflow-y-auto pr-1">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {discogsResults.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectDiscogsRelease(item.id)}
                        title={[
                          item.title,
                          editionColorLabel(item.editionInfo?.color),
                          item.editionInfo?.edition,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                        aria-pressed={selectedDiscogsId === item.id}
                        className={`group relative flex flex-col overflow-hidden rounded-xl border bg-[#0a0a0a] text-left transition-all ${
                          selectedDiscogsId === item.id
                            ? "border-[#10b981] ring-2 ring-[#10b981]/70 bg-[#10b981]/10"
                            : "border-white/10 hover:border-[#10b981] hover:bg-white/5 focus-visible:border-[#10b981]"
                        }`}
                      >
                        {selectedDiscogsId === item.id && (
                          <span className="absolute top-2 left-2 z-10 rounded-full bg-[#10b981] px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-gray-950 shadow-lg">
                            Sélection…
                          </span>
                        )}
                        <img
                          src={proxiedImage(item.cover_image || item.thumb) || "/VA_logo.webp"}
                          alt=""
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          onError={(e) => {
                            const image = e.currentTarget;
                            if (!image.src.endsWith("/VA_logo.webp")) {
                              image.src = "/VA_logo.webp";
                            }
                          }}
                          className="w-full aspect-square object-cover bg-black/50"
                        />
                        <div className="p-2 space-y-0.5 min-w-0">
                          <p className="text-white text-[11px] font-semibold leading-tight line-clamp-2">
                            {item.title}
                          </p>
                          <p className="text-[10px] font-bold text-[#10b981]">
                            {[
                              (item.editionInfo
                                ? formatReleaseDate({
                                    releaseDate: item.editionInfo.year,
                                    releaseMonth: item.editionInfo.releaseMonth,
                                    releaseDay: item.editionInfo.releaseDay,
                                  })
                                : "") || item.year,
                              item.country,
                            ].filter(Boolean).join(" • ") || "Année inconnue"}
                          </p>
                          <p className="text-[10px] text-gray-500 truncate">
                            {[
                              item.editionInfo?.label || item.label?.[0],
                              item.editionInfo?.catno || item.catno,
                            ]
                              .filter(Boolean)
                              .join(" · ") || item.format?.join(" · ")}
                          </p>
                          {(item.editionInfo?.color || item.editionInfo?.edition) && (
                            <p className="text-[10px] leading-snug line-clamp-2">
                              {item.editionInfo?.color && (
                                <span className="inline-flex items-center gap-1 font-bold text-gray-200">
                                  <span
                                    aria-hidden="true"
                                    className="inline-block h-2 w-2 shrink-0 rounded-full border border-white/30"
                                    style={{
                                      backgroundColor: editionColorCss(item.editionInfo.color),
                                    }}
                                  />
                                  {editionColorLabel(item.editionInfo.color)}
                                </span>
                              )}
                              {item.editionInfo?.color && item.editionInfo?.edition ? " · " : ""}
                              {item.editionInfo?.edition && (
                                <span className="text-[#10b981]">{item.editionInfo.edition}</span>
                              )}
                            </p>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Main Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label htmlFor="album-title" className="text-[10px] font-black uppercase tracking-widest text-gray-500 ml-1">Titre</label>
              <input
                id="album-title"
                type="text"
                placeholder="Ex: Dark Side of the Moon"
                name="title"
                value={album.title}
                onChange={changeDataAlbum}
                required
                className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#10b981] transition-all"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="album-artist" className="text-[10px] font-black uppercase tracking-widest text-gray-500 ml-1">Artiste</label>
              <input
                id="album-artist"
                type="text"
                placeholder="Ex: Pink Floyd"
                name="artist"
                value={album.artist}
                onChange={changeDataAlbum}
                required
                className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#10b981] transition-all"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="album-cover-url" className="text-[10px] font-black uppercase tracking-widest text-gray-500 ml-1">URL de la pochette</label>
            <input
              id="album-cover-url"
              type="text"
              placeholder="https://..."
              name="coverUrl"
              value={album.coverUrl}
              onChange={changeDataAlbum}
              className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#10b981] transition-all"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="album-barcode" className="text-[10px] font-black uppercase tracking-widest text-gray-500 ml-1">Code barre</label>
            <input
              id="album-barcode"
              type="text"
              placeholder="Ex: 352415..."
              name="barCode"
              value={album.barCode?.toString() || ""}
              onChange={changeDataAlbum}
              className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#10b981] transition-all"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label htmlFor="album-year" className="text-[10px] font-black uppercase tracking-widest text-gray-500 ml-1">Année</label>
              <input
                id="album-year"
                type="number"
                placeholder="1973"
                name="year"
                value={album.year}
                onChange={changeDataAlbum}
                className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#10b981] transition-all"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="album-release-date" className="text-[10px] font-black uppercase tracking-widest text-gray-500 ml-1">Date complète (optionnel)</label>
              <input
                id="album-release-date"
                type="date"
                value={toDateInputValue(album.year, album.releaseMonth, album.releaseDay)}
                onChange={(e) => {
                  const parsed = parseDateInputValue(e.target.value);
                  setAlbum?.((prev) => ({
                    ...prev,
                    // Choisir une date remplit aussi l'année ; effacer le
                    // calendrier ne retire que mois/jour (année conservée).
                    year: parsed.year || prev.year,
                    releaseMonth: parsed.releaseMonth,
                    releaseDay: parsed.releaseDay,
                  }));
                }}
                className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#10b981] transition-all [color-scheme:dark]"
              />
              <p className="text-[10px] text-gray-500 ml-1">Laissez vide si vous ne connaissez que l'année.</p>
            </div>
            <div className="space-y-1">
              <label htmlFor="album-track-count" className="text-[10px] font-black uppercase tracking-widest text-gray-500 ml-1">Pistes</label>
              <input
                id="album-track-count"
                type="number"
                placeholder="10"
                name="trackCount"
                value={album.trackCount}
                onChange={changeDataAlbum}
                className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#10b981] transition-all"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="album-disk-count" className="text-[10px] font-black uppercase tracking-widest text-gray-500 ml-1">Disques</label>
              <input
                id="album-disk-count"
                type="number"
                placeholder="1"
                name="diskCount"
                value={album.diskCount}
                onChange={changeDataAlbum}
                className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#10b981] transition-all"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="album-edition-size" className="text-[10px] font-black uppercase tracking-widest text-gray-500 ml-1">Exemplaires (édition)</label>
              <input
                id="album-edition-size"
                type="number"
                min="1"
                placeholder="100"
                name="editionSize"
                value={album.editionSize ?? ""}
                onChange={changeDataAlbum}
                className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#10b981] transition-all"
              />
            </div>
          </div>

          {/* Technical Selects */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label htmlFor="album-format" className="text-[10px] font-black uppercase tracking-widest text-gray-500 ml-1">Format</label>
              <select
                id="album-format"
                name="formatId"
                value={album.formatId}
                onChange={changeDataAlbum}
                className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#10b981] transition-all"
              >
                <option value="">-- Format --</option>
                {allMetadata?.formats?.map((f: MetadataItem) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="album-variant" className="text-[10px] font-black uppercase tracking-widest text-gray-500 ml-1">Variante</label>
              <select
                id="album-variant"
                name="variantId"
                value={album.variantId}
                onChange={changeDataAlbum}
                className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#10b981] transition-all"
              >
                <option value="">-- Variante --</option>
                {allMetadata?.variants?.map((v: MetadataItem) => (
                  <option key={v.id} value={v.id}>{v.nameFR || v.nameEN || v.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label htmlFor="album-genre" className="text-[10px] font-black uppercase tracking-widest text-gray-500 ml-1">Genre</label>
              <select
                id="album-genre"
                name="genreId"
                value={album.genreId}
                onChange={handleGenreChange}
                className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#10b981] transition-all"
              >
                <option value="">-- Genre --</option>
                {allMetadata?.genres?.map((g: MetadataItem) => (
                  <option key={g.id} value={g.id}>{g.nameFR || g.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="album-style" className="text-[10px] font-black uppercase tracking-widest text-gray-500 ml-1">Style</label>
              <select
                id="album-style"
                name="styleId"
                value={album.styleId}
                onChange={(e) => {
                  // Choix manuel : il remplace les styles Discogs pré-remplis.
                  setAlbum?.((prev) => ({
                    ...prev,
                    styleId: e.target.value,
                    styleIds: e.target.value ? [e.target.value] : [],
                    discogsStyleNames: [],
                  }));
                }}
                disabled={!album.genreId}
                className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#10b981] transition-all disabled:opacity-50"
              >
                <option value="">{album.genreId ? "-- Style --" : "-- Genre d'abord --"}</option>
                {availableStyles.map((s: MetadataItem) => (
                  <option key={s.id} value={s.id}>{s.nameFR || s.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="album-color" className="text-[10px] font-black uppercase tracking-widest text-gray-500 ml-1">Couleur précise</label>
            <input
              id="album-color"
              type="text"
              placeholder="Ex : Bleu translucide"
              name="color"
              value={album.color}
              onChange={changeDataAlbum}
              className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#10b981] transition-all"
            />
          </div>

          {/* Collection Checkbox */}
          {!isCollectionContext && (
            <label className="flex items-center gap-3 p-4 bg-[#0a0a0a]/50 rounded-xl border border-white/10 cursor-pointer group">
              <input
                type="checkbox"
                name="addToCollection"
                checked={addAlbumToCollection}
                onChange={() => setAddAlbumToCollection(!addAlbumToCollection)}
                className="w-5 h-5 rounded border-white/10 text-[#10b981] focus:ring-[#10b981] bg-black"
              />
              <span className="text-sm font-medium text-gray-300 group-hover:text-white transition-colors">Je possède cet album</span>
            </label>
          )}

          {/* Price & Condition */}
          {(addAlbumToCollection || isCollectionContext) && (
            <div className="space-y-4 p-4 bg-[#10b981]/5 rounded-xl border border-amber-500/20">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label htmlFor="album-price" className="text-[10px] font-black uppercase tracking-widest text-[#10b981]-500/70 ml-1">Prix (€, hors port)</label>
                  <input
                    id="album-price"
                    type="number"
                    step="0.01"
                    min="0"
                    max="20000000"
                    placeholder="20.00"
                    name="price"
                    value={album.price}
                    onChange={changeDataAlbum}
                    className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#10b981] transition-all"
                  />
                </div>
                <label className="flex items-center gap-3 p-3 bg-[#0a0a0a]/60 rounded-xl border border-white/10 cursor-pointer group">
                  <input
                    type="checkbox"
                    name="gifted"
                    checked={album.gifted === true}
                    onChange={changeDataAlbum}
                    className="w-5 h-5 rounded border-white/10 text-[#10b981] focus:ring-[#10b981] bg-black"
                  />
                  <span className="text-sm font-medium text-gray-300 group-hover:text-white transition-colors">Offert (cadeau)</span>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label htmlFor="album-condition" className="text-[10px] font-black uppercase tracking-widest text-[#10b981]-500/70 ml-1">État</label>
                  <select
                    id="album-condition"
                    name="conditionId"
                    value={album.conditionId}
                    onChange={changeDataAlbum}
                    className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#10b981] transition-all"
                  >
                    <option value="">-- État --</option>
                    {allMetadata?.conditions?.map((c: MetadataItem) => (
                      <option key={c.id} value={c.id}>{c.nameFR || c.nameEN || c.name}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="album-copy-number" className="text-[10px] font-black uppercase tracking-widest text-[#10b981]-500/70 ml-1">Numéro de l'exemplaire (facultatif)</label>
                  <input
                    id="album-copy-number"
                    type="text"
                    placeholder="Ex : 4/10"
                    name="copyNumber"
                    value={album.copyNumber ?? ""}
                    onChange={changeDataAlbum}
                    className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#10b981] transition-all"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label htmlFor="album-bought-at" className="text-[10px] font-black uppercase tracking-widest text-[#10b981]-500/70 ml-1">
                  {album.gifted ? "Date du cadeau (facultatif)" : "Date d'achat (facultatif)"}
                </label>
                <input
                  id="album-bought-at"
                  type="date"
                  name="boughtAt"
                  value={album.boughtAt ?? ""}
                  onChange={changeDataAlbum}
                  className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#10b981] transition-all"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="album-notes" className="text-[10px] font-black uppercase tracking-widest text-[#10b981]-500/70 ml-1">Observation (facultatif)</label>
                <textarea
                  id="album-notes"
                  name="notes"
                  rows={3}
                  value={album.notes ?? ""}
                  onChange={changeDataAlbum}
                  placeholder="Une info particulière sur ce vinyle..."
                  className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#10b981] transition-all resize-y"
                />
              </div>
            </div>
          )}

          {/* Form Actions */}
          <div className="flex gap-4 pt-4 sticky bottom-0 bg-white/5 pb-2">
            <button
              type="button"
              className="flex-1 px-4 py-4 bg-gray-700 text-white font-bold rounded-2xl hover:bg-gray-600 transition-colors"
              onClick={() => setModaleAddNewAlbum(false)}
            >
              Annuler
            </button>
            <button 
              type="submit" 
              className="flex-1 px-4 py-4 bg-[#10b981] text-gray-950 font-black rounded-2xl hover:bg-amber-400 active:scale-95 transition-all shadow-xl shadow-[#10b981]/10"
            >
              ENREGISTRER
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Modale;
