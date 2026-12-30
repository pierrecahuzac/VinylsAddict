import axios from "axios";
import { useEffect, useRef, useState, type ChangeEvent, type MouseEvent, type SyntheticEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { translateColorToFr } from "../../lib/color";
import ColorSwatch from "../../components/ColorSwatch/index.tsx";
import OtherCopies from "../../components/OtherCopies/index.tsx";
import { 
  IoTrashOutline, 
  IoCalendarOutline, 
  IoDiscOutline, 
  IoPricetagOutline, 
  IoStarOutline, 
  IoColorPaletteOutline,
  IoAlbumsOutline,
  IoMusicalNotesOutline,
  IoCloseOutline,
  IoImagesOutline,
  IoCloudUploadOutline,
  IoCameraOutline,
  IoPencilOutline,
  IoChevronBackOutline,
  IoChevronForwardOutline,
  IoTrendingUpOutline,
  IoOpenOutline,
  IoHeart,
  IoHeartOutline,
} from "react-icons/io5";
import { useUser } from "../../contexts/userContext";
import useToast from "../../hooks/useToast";
import { useCollection } from "../../hooks/useCollection.ts";
import { useModalA11y } from "../../hooks/useModalA11y";
import BackButton from "../../components/BackButton/index.tsx";
import { discogsReleaseUrl } from "../../lib/discogs";
import { formatReleaseDate } from "../../lib/releaseDate";

import type { FullAlbumState } from "../../types/album";

type LightboxImage = {
  src: string;
  alt: string;
};

const formatMarketPrice = (value: number, currency: string) => {
  try {
    return new Intl.NumberFormat("fr-FR", { style: "currency", currency }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
};

type LightboxState = {
  images: LightboxImage[];
  index: number;
};

type EditFormState = {
  price: string;
  conditionId: string;
  copyNumber: string;
  editionSize: string;
  boughtAt: string;
  notes: string;
  signed: boolean;
  gifted: boolean;
};

const getImageUrl = (url: string) => {
  if (!url) return "/placeholder.jpg";
  // Certaines URLs stockées en BDD sont absolues (parfois avec "https//" sans ":") :
  // on normalise et on ne préfixe jamais deux fois le domaine de l'API.
  const fixed = /^https?\/\//i.test(url)
    ? url.replace(/^(https?)\/\//i, "$1://")
    : url;
  if (/^https?:\/\//i.test(fixed) || fixed.startsWith("//")) return fixed;
  const base = (import.meta.env.VITE_BACKEND_URL_DEV as string | undefined)?.replace(/\/api\/?$/, "") || "";
  return `${base}${fixed.startsWith("/") ? "" : "/"}${fixed}`;
};

const MyAlbumDetails = () => {
  const { albumId } = useParams<{ albumId: string }>();
  const { userIsLogged } = useUser();
  const { allMetadata, getAllMetadata } = useCollection();

  const [data, setData] = useState<FullAlbumState | null>(null);
  const [marketPriceState, setMarketPriceState] = useState<{
    albumId: string;
    discogsId?: number | null;
    value: number;
    currency: string;
    label: string;
    // "stored" = prix mémorisé en base, affiché quand Discogs ne répond pas.
    source?: string;
    low?: number | null;
    high?: number | null;
    lastSold?: string | null;
    at?: string | null;
  } | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [modaleDeleteAlbum, setModaleDeleteAlbum] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingImageId, setDeletingImageId] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);
  const lightboxTouchStartX = useRef<number | null>(null);
  const lightboxRef = useRef<HTMLDivElement>(null);
  // Effet zoom façon iPhone (FLIP) : rectangle de la vignette cliquée
  const lightboxImgRef = useRef<HTMLImageElement>(null);
  const originRectRef = useRef<DOMRect | null>(null);
  const lightboxOpenedRef = useRef(false);
  const lightboxClosingRef = useRef(false);
  const editModalRef = useRef<HTMLDivElement>(null);
  const deleteModalRef = useRef<HTMLDivElement>(null);
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [updatingSigned, setUpdatingSigned] = useState(false);
  const [updatingGifted, setUpdatingGifted] = useState(false);
  const [updatingEditionSize, setUpdatingEditionSize] = useState(false);
  const [modaleEditAlbum, setModaleEditAlbum] = useState(false);
  const [editForm, setEditForm] = useState<EditFormState>({
    price: "",
    conditionId: "",
    copyNumber: "",
    editionSize: "",
    boughtAt: "",
    notes: "",
    signed: false,
    gifted: false,
  });
  const [updatingEdit, setUpdatingEdit] = useState(false);
  const navigate = useNavigate();
  const { onSuccess, onError } = useToast();

  useEffect(() => {
    const fetchFullDetails = async () => {
      if (!albumId) return;
      try {
        setLoading(true);
        setError(null);
        const userRes = await axios.get(
          `${import.meta.env.VITE_BACKEND_URL_DEV}/users/albums/${albumId}`,
          {
            withCredentials: true,
          },
        );

        setData(userRes.data);
      } catch (err) {
        if (axios.isAxiosError(err)) {
          console.log(err.response?.data?.message);
        }
        console.log("Erreur lors du chargement :", err);
        setError("Impossible de charger les détails de cet album.");
      } finally {
        setLoading(false);
      }
    };

    fetchFullDetails();
    getAllMetadata();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [albumId, userIsLogged]);

  // Cœur wishlist sur l'exemplaire : même bascule que sur la fiche catalogue
  // (vide = hors wishlist, plein = en wishlist, reclic = retrait).
  useEffect(() => {
    const masterId = data?.userAlbum?.album?.id || data?.album?.id;
    if (!masterId || !userIsLogged) return;
    let cancelled = false;
    (async () => {
      try {
        const response = await axios.get(
          `${import.meta.env.VITE_BACKEND_URL_DEV}/wishlists/albums/check/${masterId}`,
          { withCredentials: true },
        );
        if (!cancelled) {
          setIsWishlisted(
            response.data.wishlisted === true ||
              response.data.message === "Album présent dans la wishlist",
          );
        }
      } catch {
        if (!cancelled) setIsWishlisted(false);
      }
    })();
    return () => { cancelled = true; };
  }, [data, userIsLogged]);

  const toggleWishlist = async () => {
    const masterId = data?.userAlbum?.album?.id || data?.album?.id;
    if (!masterId) return;
    try {
      if (isWishlisted) {
        await axios.delete(`${import.meta.env.VITE_BACKEND_URL_DEV}/wishlists/${masterId}`, { withCredentials: true });
        setIsWishlisted(false);
      } else {
        await axios.post(`${import.meta.env.VITE_BACKEND_URL_DEV}/wishlists/${masterId}`, {}, { withCredentials: true });
        setIsWishlisted(true);
      }
    } catch (err) {
      console.error("Bascule wishlist impossible :", err);
      onError("Impossible de mettre à jour la wishlist.");
    }
  };

  // Prix estimé du vinyle : suggestions Discogs basées sur les ventes
  // finalisées (état de l'exemplaire). Résolution de l'id Discogs côté API
  // via code-barres, puis titre/artist ; cache 24h.
  useEffect(() => {
    if (!albumId) return;
    let cancelled = false;
    const fetchMarketPrice = async () => {
      try {
        const res = await axios.get(
          `${import.meta.env.VITE_BACKEND_URL_DEV}/discogs/price`,
          { params: { albumId }, withCredentials: true },
        );
        const price = res.data;
        if (!cancelled && price?.available && typeof price.reference?.value === "number") {
          setMarketPriceState({
            albumId,
            discogsId: price.discogsId ?? null,
            value: price.reference.value,
            currency: price.currency || "EUR",
            label: price.reference.label || "",
            source: price.source || "",
            low: price.low ?? null,
            high: price.high ?? null,
            lastSold: price.lastSold || null,
            at: price.at ?? null,
          });
        }
      } catch (err) {
        console.error("Erreur estimation prix Discogs:", err);
      }
    };
    void fetchMarketPrice();
    return () => {
      cancelled = true;
    };
  }, [albumId]);

  const prefersReducedMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const openCoverLightbox = (e: MouseEvent<HTMLButtonElement>) => {
    const cover = data?.userAlbum?.album?.coverUrl || data?.album?.coverUrl || "/placeholder.jpg";
    const title = data?.userAlbum?.album?.title || data?.album?.title || "";
    originRectRef.current =
      e.currentTarget.querySelector("img")?.getBoundingClientRect() ?? null;
    setLightbox({ images: [{ src: cover, alt: title ? `Pochette de ${title}` : "Pochette" }], index: 0 });
  };

  const openPhotosLightbox = (index: number, e: MouseEvent<HTMLButtonElement>) => {
    const images = (data?.userAlbum?.images ?? []).map((img, i) => ({
      src: getImageUrl(img.url),
      alt: `Photo ${i + 1} du vinyle`,
    }));
    if (images.length === 0) return;
    originRectRef.current =
      e.currentTarget.querySelector("img")?.getBoundingClientRect() ?? null;
    setLightbox({ images, index });
  };

  // Fermeture animée : l'image repart vers la vignette d'origine (FLIP inversé).
  const closeLightbox = () => {
    if (lightboxClosingRef.current) return;
    const img = lightboxImgRef.current;
    const origin = originRectRef.current;
    const overlay = lightboxRef.current;
    if (!img || !origin || prefersReducedMotion() || !img.getBoundingClientRect().width) {
      setLightbox(null);
      return;
    }
    lightboxClosingRef.current = true;
    const first = img.getBoundingClientRect();
    const dx = origin.left - first.left;
    const dy = origin.top - first.top;
    const sx = origin.width / first.width;
    const sy = origin.height / first.height;
    const options: KeyframeAnimationOptions = {
      duration: 280,
      easing: "cubic-bezier(0.32, 0.72, 0, 1)",
      fill: "forwards",
    };
    const zoomOut = img.animate(
      [
        { transform: "none", opacity: 1 },
        {
          transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`,
          transformOrigin: "top left",
          opacity: 0.55,
        },
      ],
      options,
    );
    overlay?.animate([{ opacity: 1 }, { opacity: 0 }], options);
    const finish = () => {
      lightboxClosingRef.current = false;
      setLightbox(null);
    };
    zoomOut.finished.then(finish, finish);
  };

  // Ouverture animée : l'image part de la vignette et occupe le centre (FLIP).
  // Ne joue qu'à l'ouverture (pas au changement de photo dans le carrousel).
  useEffect(() => {
    if (!lightbox) {
      lightboxOpenedRef.current = false;
      return;
    }
    if (lightboxOpenedRef.current) return;
    lightboxOpenedRef.current = true;

    const img = lightboxImgRef.current;
    const origin = originRectRef.current;
    if (!img || !origin || prefersReducedMotion()) return;

    const play = () => {
      if (!img.isConnected) return;
      const last = img.getBoundingClientRect();
      if (!last.width || !last.height) return;
      const dx = origin.left - last.left;
      const dy = origin.top - last.top;
      const sx = origin.width / last.width;
      const sy = origin.height / last.height;
      img.animate(
        [
          {
            transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`,
            transformOrigin: "top left",
            opacity: 0.55,
          },
          { transform: "none", transformOrigin: "top left", opacity: 1 },
        ],
        { duration: 340, easing: "cubic-bezier(0.32, 0.72, 0, 1)" },
      );
      lightboxRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 240,
      });
    };

    if (img.complete && img.naturalWidth > 0) play();
    else img.addEventListener("load", play, { once: true });
  }, [lightbox]);

  // Le carrousel est piloté au clavier (flèches + Échap) et par swipe sur mobile.
  useEffect(() => {
    if (!lightbox) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft" && lightbox.images.length > 1) {
        setLightbox((prev) =>
          prev
            ? { ...prev, index: (prev.index - 1 + prev.images.length) % prev.images.length }
            : prev,
        );
      } else if (event.key === "ArrowRight" && lightbox.images.length > 1) {
        setLightbox((prev) =>
          prev ? { ...prev, index: (prev.index + 1) % prev.images.length } : prev,
        );
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [lightbox]);

  useModalA11y(lightboxRef, closeLightbox, Boolean(lightbox));
  useModalA11y(editModalRef, () => setModaleEditAlbum(false), modaleEditAlbum);
  useModalA11y(deleteModalRef, () => setModaleDeleteAlbum(false), modaleDeleteAlbum);

  const goToPreviousPhoto = () => {
    setLightbox((prev) =>
      prev
        ? { ...prev, index: (prev.index - 1 + prev.images.length) % prev.images.length }
        : prev,
    );
  };

  const goToNextPhoto = () => {
    setLightbox((prev) =>
      prev ? { ...prev, index: (prev.index + 1) % prev.images.length } : prev,
    );
  };

  if (loading)
    return (
      <div className="flex justify-center items-center h-full">
        <p role="status" className="text-[#10b981] animate-pulse">Chargement de ton disque...</p>
      </div>
    );

  if (error || !data)
    return (
      <div className="flex flex-col items-center justify-center h-full p-4 space-y-4">
        <p role="alert" className="text-red-500 font-bold">{error || "Album introuvable"}</p>
        <button onClick={() => navigate(-1)} className="text-gray-400 hover:text-white underline">
          Retourner en arrière
        </button>
      </div>
    );

  const album = data.userAlbum?.album || data.album;
  const userAlbum = data.userAlbum;
  // Prix estimé seulement si celui en mémoire correspond bien à l'album affiché.
  const marketPrice =
    marketPriceState?.albumId === albumId ? marketPriceState : null;
  // Lien vers la page Discogs de la pression (id stocké en base, ou celui
  // renvoyé par l'appel de prix qui vient de le résoudre).
  const discogsUrl = discogsReleaseUrl(album?.discogsId ?? marketPrice?.discogsId);

  const refreshDetails = async () => {
    if (!albumId) return;
    try {
      const userRes = await axios.get(
        `${import.meta.env.VITE_BACKEND_URL_DEV}/users/albums/${albumId}`,
        { withCredentials: true },
      );
      setData(userRes.data);
    } catch (err) {
      console.log("Erreur refresh:", err);
    }
  };

  const openEditModal = () => {
    setEditForm({
      price: userAlbum?.price != null ? String(userAlbum.price) : "",
      conditionId: userAlbum?.condition?.id || "",
      copyNumber: userAlbum?.copyNumber || "",
      editionSize: userAlbum?.editionSize != null ? String(userAlbum.editionSize) : "",
      boughtAt: userAlbum?.boughtAt ? String(userAlbum.boughtAt).slice(0, 10) : "",
      notes: userAlbum?.notes || "",
      signed: userAlbum?.signed === true,
      gifted: userAlbum?.gifted === true,
    });
    setModaleEditAlbum(true);
  };

  const handleEditChange = (
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    const { name, value, type } = e.target;
    if (type === "checkbox") {
      const checked = (e.target as HTMLInputElement).checked;
      setEditForm((prev) => ({ ...prev, [name]: checked }));
      return;
    }
    setEditForm((prev) => ({ ...prev, [name]: value }));
  };

  const submitEdit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!userAlbum) return;

    const rawPrice = editForm.price.trim();
    const price = rawPrice === "" ? null : Number(rawPrice);
    if (price !== null && (Number.isNaN(price) || price < 0)) {
      onError("Le prix d'achat est invalide.");
      return;
    }

    const rawEdition = editForm.editionSize.trim();
    const editionSize = rawEdition === "" ? null : Number(rawEdition);
    if (editionSize !== null && (!Number.isInteger(editionSize) || editionSize < 1)) {
      onError("Le nombre d'exemplaires doit être un entier positif.");
      return;
    }

    setUpdatingEdit(true);
    try {
      await axios.put(
        `${import.meta.env.VITE_BACKEND_URL_DEV}/collections/${userAlbum.id}`,
        {
          price,
          conditionId: editForm.conditionId || null,
          copyNumber: editForm.copyNumber.trim() || null,
          editionSize,
          boughtAt: editForm.boughtAt || null,
          notes: editForm.notes.trim() || null,
          signed: editForm.signed,
          gifted: editForm.gifted,
        },
        { withCredentials: true },
      );
      onSuccess("Vinyle mis à jour !");
      setModaleEditAlbum(false);
      await refreshDetails();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        onError(err.response?.data?.message || "Erreur lors de la mise à jour.");
      } else {
        onError("Erreur lors de la mise à jour.");
      }
    } finally {
      setUpdatingEdit(false);
    }
  };

  const handleEditionSizeBlur = async (e: React.FocusEvent<HTMLInputElement>) => {
    if (!userAlbum) return;
    const raw = e.target.value;
    const value = raw === "" ? null : Number(raw);
    if (value !== null && (!Number.isInteger(value) || value < 1)) {
      onError("Le nombre d'exemplaires doit être un entier positif.");
      return;
    }
    if (value === (userAlbum.editionSize ?? null)) return;
    setUpdatingEditionSize(true);
    try {
      await axios.put(
        `${import.meta.env.VITE_BACKEND_URL_DEV}/collections/${userAlbum.id}`,
        { editionSize: value },
        { withCredentials: true },
      );
      await refreshDetails();
    } catch {
      onError("Erreur lors de la mise à jour.");
    } finally {
      setUpdatingEditionSize(false);
    }
  };

  const handleCopyNumberBlur = async (e: React.FocusEvent<HTMLInputElement>) => {
    if (!userAlbum) return;
    const value = e.target.value.trim() || null;
    if (value === (userAlbum.copyNumber ?? null)) return;
    setUpdatingEditionSize(true);
    try {
      await axios.put(
        `${import.meta.env.VITE_BACKEND_URL_DEV}/collections/${userAlbum.id}`,
        { copyNumber: value },
        { withCredentials: true },
      );
      await refreshDetails();
    } catch {
      onError("Erreur lors de la mise à jour.");
    } finally {
      setUpdatingEditionSize(false);
    }
  };

  const isAtLimit = (userAlbum?.images?.length || 0) >= 5;

  const handleToggleSigned = async () => {
    if (!userAlbum) return;
    setUpdatingSigned(true);
    try {
      await axios.put(
        `${import.meta.env.VITE_BACKEND_URL_DEV}/collections/${userAlbum.id}`,
        { signed: !userAlbum.signed },
        { withCredentials: true },
      );
      await refreshDetails();
    } catch {
      onError("Erreur lors de la mise à jour.");
    } finally {
      setUpdatingSigned(false);
    }
  };

  const handleToggleGifted = async () => {
    if (!userAlbum) return;
    setUpdatingGifted(true);
    try {
      await axios.put(
        `${import.meta.env.VITE_BACKEND_URL_DEV}/collections/${userAlbum.id}`,
        { gifted: !userAlbum.gifted },
        { withCredentials: true },
      );
      await refreshDetails();
    } catch {
      onError("Erreur lors de la mise à jour.");
    } finally {
      setUpdatingGifted(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !userAlbum) return;

    if (isAtLimit) {
      onError("Limite de 5 photos atteinte pour cet album.");
      e.target.value = "";
      return;
    }

    // validation front légère
    if (!["image/jpeg", "image/png", "image/webp", "image/jpg"].includes(file.type)) {
      onError("Format non supporté. JPEG/PNG/WebP uniquement.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      onError("Image trop lourde (max 5MB).");
      return;
    }

    const formData = new FormData();
    formData.append("image", file);

    try {
      setUploading(true);
      await axios.post(
        `${import.meta.env.VITE_BACKEND_URL_DEV}/collections/${userAlbum.id}/images`,
        formData,
        {
          withCredentials: true,
          headers: { "Content-Type": "multipart/form-data" },
        }
      );
      onSuccess("Photo ajoutée (métadonnées nettoyées) !");
      await refreshDetails();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        onError(err.response?.data?.message || "Erreur lors de l'upload.");
      } else {
        onError("Erreur lors de l'upload.");
      }
    } finally {
      setUploading(false);
      // reset input
      e.target.value = "";
    }
  };

  const handleImageDelete = async (imageId: string) => {
    if (!userAlbum) return;
    try {
      setDeletingImageId(imageId);
      await axios.delete(
        `${import.meta.env.VITE_BACKEND_URL_DEV}/collections/${userAlbum.id}/images/${imageId}`,
        { withCredentials: true }
      );
      onSuccess("Photo supprimée !");
      await refreshDetails();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        onError(err.response?.data?.message || "Erreur lors de la suppression.");
      } else {
        onError("Erreur lors de la suppression.");
      }
    } finally {
      setDeletingImageId(null);
    }
  };

  const submitDeleteUserAlbum = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!userAlbum) return;

    try {
      await axios.delete(
        `${import.meta.env.VITE_BACKEND_URL_DEV}/collections/${userAlbum.id}`,
        { withCredentials: true },
      );
      setModaleDeleteAlbum(false);
      navigate(`/collection`);
    } catch (err) {
      console.error("Erreur lors de la suppression de l'album :", err);
      onError("Erreur lors de la suppression.");
    }
  };

  return (
    <div className="flex flex-col min-h-full bg-[#0a0a0a] text-white pb-20">
      {/* Hero Image Section - responsive max-h sur PC */}
      <div className="relative w-full max-w-5xl mx-auto aspect-square md:aspect-[16/10] max-h-[65vh] md:max-h-[480px] overflow-hidden shadow-2xl md:rounded-b-2xl">
        <button
          type="button"
          onClick={openCoverLightbox}
          className="w-full h-full cursor-zoom-in"
          title="Voir l'image en grand"
          aria-label="Agrandir l'image de l'album"
        >
          <img
            src={album?.coverUrl || "/placeholder.jpg"}
            alt={`Pochette de ${album?.title || "l'album"}`}
            className="w-full h-full object-cover"
          />
        </button>
        <div className="hero-fade pointer-events-none absolute inset-0" />

        <div className="absolute top-4 left-4 z-10 rounded-full bg-black/40 px-3 py-1.5 backdrop-blur-sm">
          <BackButton fallback="/collection" className="text-white" />
        </div>

        {userIsLogged && (
          <button
            type="button"
            onClick={toggleWishlist}
            aria-pressed={isWishlisted}
            aria-label={isWishlisted ? "Retirer de la wishlist" : "Ajouter à la wishlist"}
            title={isWishlisted ? "Retirer de la wishlist" : "Ajouter à la wishlist"}
            className="absolute top-4 right-4 z-10 flex items-center justify-center w-11 h-11 rounded-full bg-black/60 backdrop-blur-md border border-white/15 text-red-500 shadow-lg transition-transform hover:scale-110 active:scale-95"
          >
            {isWishlisted ? <IoHeart size={22} aria-hidden /> : <IoHeartOutline size={22} aria-hidden />}
          </button>
        )}

        <div className="absolute bottom-0 left-0 p-6 w-full">
          <p className="text-[#10b981] text-sm font-bold uppercase tracking-[0.2em] mb-2 drop-shadow-lg">
            Ma Collection
          </p>
          <h1 className="text-3xl font-bold leading-tight drop-shadow-lg">
            <button
              onClick={() => album?.title && navigate(`/versions/${encodeURIComponent(album.title)}`)}
              className="hover:underline text-left"
            >
              {album?.title}
            </button>
          </h1>
          <button
            onClick={() => album?.artist && navigate(`/artist/${encodeURIComponent(album.artist)}`)}
            className="text-xl text-gray-300 drop-shadow-md hover:text-[#10b981] hover:underline text-left block"
          >
            {album?.artist}
          </button>
        </div>
      </div>

      <div className="p-6 space-y-8 max-w-5xl mx-auto w-full">
        {/* Quick Actions (Edit / Delete) */}
        <div className="flex flex-wrap justify-center gap-3">
          <button
            onClick={openEditModal}
            className="flex items-center gap-2 px-4 py-2 bg-[#10b981]/15 text-[#10b981] border border-[#10b981]/40 rounded-lg hover:bg-[#10b981] hover:text-gray-950 transition-all text-sm font-bold"
          >
            <IoPencilOutline size={18} aria-hidden />
            Modifier
          </button>
          <button
            onClick={() => setModaleDeleteAlbum(true)}
            className="flex items-center gap-2 px-4 py-2 bg-red-500/10 text-red-500 border border-red-500/30 rounded-lg hover:bg-red-500 hover:text-white transition-all text-sm font-bold"
          >
            <IoTrashOutline size={18} aria-hidden />
            Supprimer de la collection
          </button>
          {discogsUrl && (
            <a
              href={discogsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-4 py-2 bg-white/5 text-gray-300 border border-white/10 rounded-lg hover:bg-white/10 hover:text-white transition-all text-sm font-bold"
            >
              <IoOpenOutline size={18} aria-hidden />
              Voir sur Discogs
            </a>
          )}
        </div>

        {/* Details Grid */}
        <div className="grid grid-cols-1 gap-4">
          
          {/* Purchase Info Card */}
          <div className="bg-white/5/40 p-5 rounded-2xl border border-white/10/50 space-y-4">
            <h2 className="text-xs font-black uppercase tracking-widest text-gray-500 border-b border-white/10 pb-2">Infos d'acquisition</h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <p className="text-[10px] text-gray-400 font-bold uppercase flex items-center gap-1">
                  <IoPricetagOutline size={12} aria-hidden /> Prix (hors port)
                </p>
                <p className="text-lg font-bold text-[#10b981]">{userAlbum?.price ? `${userAlbum.price} €` : "—"}</p>
              </div>
              {marketPrice && (
                <div className="space-y-1" data-testid="market-price">
                  <p className="text-[10px] text-gray-400 font-bold uppercase flex items-center gap-1">
                    <IoTrendingUpOutline size={12} aria-hidden />
                    {marketPrice.source === "stored"
                      ? "Dernier prix connu"
                      : "Prix estimé (marché)"}
                  </p>
                  <p className="text-lg font-bold text-amber-400">
                    {formatMarketPrice(marketPrice.value, marketPrice.currency)}
                  </p>
                  {(marketPrice.label || marketPrice.at) && (
                    <p className="text-[10px] text-gray-500">
                      {marketPrice.label}
                      {marketPrice.source === "stored" && marketPrice.at
                        ? ` · prix du ${new Date(marketPrice.at).toLocaleDateString("fr-FR")}`
                        : ""}
                    </p>
                  )}
                  {marketPrice.low != null && marketPrice.high != null && (
                    <p className="text-[10px] text-gray-500">
                      de {formatMarketPrice(marketPrice.low, marketPrice.currency)} à{" "}
                      {formatMarketPrice(marketPrice.high, marketPrice.currency)}
                    </p>
                  )}
                  {marketPrice.lastSold && (
                    <p className="text-[10px] text-gray-600">
                      Dernière vente : {marketPrice.lastSold}
                    </p>
                  )}
                  {discogsUrl && (
                    <a
                      href={discogsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[10px] text-gray-500 hover:text-[#10b981] hover:underline underline-offset-2"
                    >
                      Source : Discogs <IoOpenOutline size={10} aria-hidden />
                    </a>
                  )}
                </div>
              )}
              <div className="space-y-1">
                <p className="text-[10px] text-gray-400 font-bold uppercase flex items-center gap-1">
                  <IoStarOutline size={12} aria-hidden /> État
                </p>
                <p className="text-gray-100 font-medium">{userAlbum?.condition?.nameFR || "—"}</p>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] text-gray-400 font-bold uppercase flex items-center gap-1">
                  <IoCalendarOutline size={12} aria-hidden /> {userAlbum?.gifted ? "Date du cadeau" : "Date d'achat"}
                </p>
                <p className="text-gray-100 font-medium">
                  {userAlbum?.boughtAt
                    ? new Date(`${String(userAlbum.boughtAt).slice(0, 10)}T12:00:00`).toLocaleDateString("fr-FR")
                    : "—"}
                </p>
              </div>
            </div>
            <div className="space-y-1 pt-2 border-t border-white/10">
              <label htmlFor="my-edition-size" className="text-[10px] text-gray-400 font-bold uppercase">Exemplaires de mon édition (facultatif)</label>
              <input
                id="my-edition-size"
                type="number"
                min="1"
                key={`${userAlbum?.id ?? "edition"}-${userAlbum?.editionSize ?? ""}`}
                defaultValue={userAlbum?.editionSize ?? ""}
                onBlur={handleEditionSizeBlur}
                placeholder="Ex : 100"
                disabled={updatingEditionSize}
                className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-sm text-gray-100 focus:outline-none focus:border-[#10b981] disabled:opacity-50"
              />
              {album?.editionSize != null && (
                <p className="text-[10px] text-gray-500">Édition globale : {album.editionSize} exemplaires</p>
              )}
            </div>
            <div className="space-y-1">
              <label htmlFor="my-copy-number" className="text-[10px] text-gray-400 font-bold uppercase">Numéro de mon exemplaire (ex : 4/10)</label>
              <input
                id="my-copy-number"
                type="text"
                key={`${userAlbum?.id ?? "copy"}-${userAlbum?.copyNumber ?? ""}`}
                defaultValue={userAlbum?.copyNumber ?? ""}
                onBlur={handleCopyNumberBlur}
                placeholder="Ex : 4/10"
                disabled={updatingEditionSize}
                className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-sm text-gray-100 focus:outline-none focus:border-[#10b981] disabled:opacity-50"
              />
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <p className="text-[10px] text-gray-400 font-bold uppercase">Dédicassé</p>
              <button
                onClick={handleToggleSigned}
                disabled={updatingSigned}
                className={`px-3 py-1 rounded-full text-xs font-bold border transition ${
                  userAlbum?.signed
                    ? "bg-amber-500/20 text-amber-400 border-amber-500/40"
                    : "bg-white/5 text-gray-400 border-white/10"
                } disabled:opacity-50`}
              >
                {updatingSigned ? "..." : userAlbum?.signed ? "Oui" : "Non"}
              </button>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <p className="text-[10px] text-gray-400 font-bold uppercase">Offert</p>
              <button
                onClick={handleToggleGifted}
                disabled={updatingGifted}
                className={`px-3 py-1 rounded-full text-xs font-bold border transition ${
                  userAlbum?.gifted
                    ? "bg-pink-500/20 text-pink-400 border-pink-500/40"
                    : "bg-white/5 text-gray-400 border-white/10"
                } disabled:opacity-50`}
              >
                {updatingGifted ? "..." : userAlbum?.gifted ? "Oui" : "Non"}
              </button>
            </div>
          </div>

          {userAlbum?.notes && (
            <div className="bg-white/5/40 p-5 rounded-2xl border border-white/10/50 space-y-2">
              <h2 className="text-xs font-black uppercase tracking-widest text-gray-500 border-b border-white/10 pb-2">
                Observation
              </h2>
              <p className="text-sm text-gray-300 whitespace-pre-wrap">{userAlbum.notes}</p>
            </div>
          )}

          {/* Technical Details Card */}
          <div className="bg-white/5/40 p-5 rounded-2xl border border-white/10/50 space-y-4">
            <h2 className="text-xs font-black uppercase tracking-widest text-gray-500 border-b border-white/10 pb-2">Fiche Technique</h2>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-6">
              <div className="flex items-center gap-3 text-sm">
                <IoCalendarOutline className="text-[#10b981] shrink-0" size={18} aria-hidden />
                <span className="text-gray-400 mr-2 shrink-0">Sortie :</span>
                <span className="text-gray-100 font-medium truncate">
                  {(album && formatReleaseDate(album)) || "—"}
                </span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <IoDiscOutline className="text-[#10b981] shrink-0" size={18} aria-hidden />
                <span className="text-gray-400 mr-2 shrink-0">Format :</span>
                <span className="text-gray-100 font-medium truncate">{album?.format?.name || "—"}</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <IoMusicalNotesOutline className="text-[#10b981] shrink-0" size={18} aria-hidden />
                <span className="text-gray-400 mr-2 shrink-0">Style :</span>
                <span className="text-gray-100 font-medium truncate">
                  {album?.styles?.length
                    ? album.styles.map((s) => s.nameFR || s.name).join(", ")
                    : "Non précisé"}
                  {album?.genres?.length
                    ? ` · ${album.genres.map((g) => g.nameFR || g.name).join(", ")}`
                    : ""}
                </span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <IoColorPaletteOutline className="text-[#10b981] shrink-0" size={18} aria-hidden />
                <span className="text-gray-400 mr-2 shrink-0">Couleur :</span>
                <span className="inline-flex items-center gap-2 text-gray-100 font-medium truncate">
                  <ColorSwatch color={album?.color} />
                  {translateColorToFr(album?.color) || "Standard"}
                </span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <IoAlbumsOutline className="text-[#10b981] shrink-0" size={18} aria-hidden />
                <span className="text-gray-400 mr-2 shrink-0">Disques :</span>
                <span className="text-gray-100 font-medium">{album?.diskNumber || "1"}</span>
              </div>
              <div className="flex items-center gap-3 text-sm col-span-full">
                <IoMusicalNotesOutline className="text-[#10b981] shrink-0" size={18} aria-hidden />
                <span className="text-gray-400 mr-2 shrink-0">Pistes :</span>
                <span className="text-gray-100 font-medium">{album?.trackCount || "—"}</span>
              </div>
            </div>
          </div>

          <OtherCopies title={album?.title} currentId={album?.id} />

          {/* Genres & Styles Section */}
          <div className="space-y-3 pt-2">
            <div className="flex flex-wrap gap-2">
              {album?.genres?.map((g) => (
                <span key={g.id} className="bg-white/5 text-gray-300 text-[10px] px-3 py-1 rounded-full uppercase font-bold tracking-tight border border-white/10">
                  {g.nameFR || g.name}
                </span>
              ))}
              {album?.styles?.map((s) => (
                <span key={s.id} className="bg-[#10b981]/10 text-[#10b981] border border-[#10b981]/20 text-[10px] px-3 py-1 rounded-full uppercase font-bold tracking-tight">
                  {s.nameFR || s.name}
                </span>
              ))}
            </div>
          </div>

          {/* Notes Section */}
          {userAlbum?.notes && (
            <div className="mt-4 p-4 bg-[#10b981]/5 border-l-4 border-amber-500 rounded-r-xl">
              <p className="text-[10px] font-black uppercase tracking-widest text-[#10b981]-500 mb-1">Mes notes</p>
              <p className="text-gray-300 italic text-sm">"{userAlbum.notes}"</p>
            </div>
          )}

          {/* Photos Collection Section */}
          <div className="bg-white/5/40 p-5 rounded-2xl border border-white/10/50 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <h2 className={`text-xs font-black uppercase tracking-widest flex items-center gap-2 ${isAtLimit ? "text-[#10b981]-500" : "text-gray-500"}`}>
                <IoImagesOutline size={14} aria-hidden /> Mes photos ({userAlbum?.images?.length || 0}/5)
              </h2>
              <label className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${isAtLimit || uploading ? "bg-gray-700 text-gray-400 cursor-not-allowed" : "bg-[#10b981] text-gray-900 hover:bg-amber-400 cursor-pointer"}`}>
                {uploading ? (
                  <span className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <IoCloudUploadOutline size={16} aria-hidden />
                )}
                {uploading ? "Envoi..." : isAtLimit ? "Limite atteinte" : "Ajouter"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleImageUpload}
                  disabled={uploading || isAtLimit}
                />
              </label>
              <label className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${isAtLimit || uploading ? "bg-gray-700 text-gray-400 cursor-not-allowed" : "bg-white/10 text-white hover:bg-white/20 cursor-pointer"}`}>
                {uploading ? (
                  <span className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <IoCameraOutline size={16} aria-hidden />
                )}
                Photo
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={handleImageUpload}
                  disabled={uploading || isAtLimit}
                />
              </label>
            </div>

            {isAtLimit && (
              <p className="text-[#10b981]-500/80 text-xs text-center -mt-2">Limite de 5 photos atteinte.</p>
            )}

            {userAlbum?.images && userAlbum.images.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {userAlbum.images.map((img, index) => (
                  <div key={img.id} className="relative group aspect-square rounded-xl overflow-hidden border border-white/10 bg-[#0a0a0a]">
                    <button
                      onClick={(e) => openPhotosLightbox(index, e)}
                      className="w-full h-full"
                      title="Voir en grand"
                    >
                      <img
                        src={getImageUrl(img.url)}
                        alt={`Photo ${index + 1} du vinyle`}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        loading="lazy"
                      />
                    </button>
                    <button
                      onClick={() => handleImageDelete(img.id)}
                      disabled={deletingImageId === img.id}
                      className="absolute top-1.5 right-1.5 p-1.5 bg-black/60 hover:bg-red-500 text-white rounded-lg backdrop-blur-sm transition-all opacity-100 md:opacity-0 md:group-hover:opacity-100 disabled:opacity-50 flex items-center justify-center min-w-[28px] min-h-[28px]"
                      title="Supprimer cette photo"
                      aria-label="Supprimer cette photo"
                    >
                      {deletingImageId === img.id ? (
                        <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <IoTrashOutline size={14} aria-hidden />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Lightbox / Carrousel */}
      {lightbox && (
        <div
          ref={lightboxRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="photo-carousel-title"
          className="fixed inset-0 z-[60] flex flex-col bg-black/90 backdrop-blur-sm"
          onClick={closeLightbox}
        >
          <h2 id="photo-carousel-title" className="sr-only">Photos du vinyle</h2>
          {/* Barre supérieure : compteur + fermeture */}
          <div
            className="flex items-center justify-between p-4 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <span aria-live="polite" className="px-3 py-1 rounded-full bg-white/10 text-xs font-bold tracking-widest">
              {lightbox.index + 1} / {lightbox.images.length}
            </span>
            <button
              onClick={closeLightbox}
              className="p-2 bg-white/10 hover:bg-white/20 text-white rounded-full backdrop-blur-sm transition-colors"
              aria-label="Fermer"
            >
              <IoCloseOutline size={28} aria-hidden />
            </button>
          </div>

          {/* Image + navigation */}
          <div
            className="relative flex-1 flex items-center justify-center min-h-0 px-4 pb-2"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => {
              lightboxTouchStartX.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              const start = lightboxTouchStartX.current;
              lightboxTouchStartX.current = null;
              if (start == null || lightbox.images.length < 2) return;
              const delta = (e.changedTouches[0]?.clientX ?? start) - start;
              if (Math.abs(delta) < 50) return;
              if (delta > 0) goToPreviousPhoto();
              else goToNextPhoto();
            }}
          >
            <img
              ref={lightboxImgRef}
              key={lightbox.images[lightbox.index]?.src}
              src={lightbox.images[lightbox.index]?.src}
              alt={lightbox.images[lightbox.index]?.alt || "aperçu vinyle"}
              className="max-w-full max-h-full object-contain rounded-xl shadow-2xl select-none"
              draggable={false}
            />

            {lightbox.images.length > 1 && (
              <>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    goToPreviousPhoto();
                  }}
                  className="absolute left-2 md:left-6 top-1/2 -translate-y-1/2 p-2 md:p-3 bg-white/10 hover:bg-white/20 text-white rounded-full backdrop-blur-sm transition-colors"
                  aria-label="Photo précédente"
                >
                  <IoChevronBackOutline size={26} aria-hidden />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    goToNextPhoto();
                  }}
                  className="absolute right-2 md:right-6 top-1/2 -translate-y-1/2 p-2 md:p-3 bg-white/10 hover:bg-white/20 text-white rounded-full backdrop-blur-sm transition-colors"
                  aria-label="Photo suivante"
                >
                  <IoChevronForwardOutline size={26} aria-hidden />
                </button>
              </>
            )}
          </div>

          {/* Miniatures */}
          {lightbox.images.length > 1 && (
            <div
              className="flex justify-center gap-2 px-4 pb-5 pt-2 overflow-x-auto"
              onClick={(e) => e.stopPropagation()}
            >
              {lightbox.images.map((image, index) => (
                <button
                  key={`${image.src}-${index}`}
                  onClick={() => setLightbox((prev) => (prev ? { ...prev, index } : prev))}
                  className={`h-14 w-14 shrink-0 rounded-lg overflow-hidden border-2 transition-all ${
                    index === lightbox.index
                      ? "border-[#10b981] opacity-100"
                      : "border-white/20 opacity-60 hover:opacity-100"
                  }`}
                  aria-label={`Afficher la photo ${index + 1}`}
                  aria-current={index === lightbox.index}
                >
                  <img
                    src={image.src}
                    alt=""
                    className="w-full h-full object-cover"
                    draggable={false}
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Edit Modal */}
      {modaleEditAlbum && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
          <div
            ref={editModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-vinyl-title"
            className="bg-white/5 w-full max-w-md rounded-2xl border border-white/10 shadow-2xl overflow-hidden"
          >
            <div className="flex justify-between items-center p-5 border-b border-white/10">
              <h2 id="edit-vinyl-title" className="text-lg font-bold text-white">Modifier le vinyle</h2>
              <button
                type="button"
                onClick={() => setModaleEditAlbum(false)}
                className="text-gray-400 hover:text-white transition-colors"
                aria-label="Fermer"
              >
                <IoCloseOutline size={24} aria-hidden />
              </button>
            </div>

            <form onSubmit={submitEdit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="space-y-1">
                <label htmlFor="edit-price" className="text-[10px] font-black uppercase tracking-widest text-gray-500 ml-1">
                  Prix d'achat (€, hors port)
                </label>
                <input
                  id="edit-price"
                  type="number"
                  step="0.01"
                  min="0"
                  max="20000000"
                  name="price"
                  value={editForm.price}
                  onChange={handleEditChange}
                  placeholder="20.00"
                  className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#10b981]"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="edit-condition" className="text-[10px] font-black uppercase tracking-widest text-gray-500 ml-1">
                  État
                </label>
                <select
                  id="edit-condition"
                  name="conditionId"
                  value={editForm.conditionId}
                  onChange={handleEditChange}
                  className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#10b981]"
                >
                  <option value="">-- Non renseigné --</option>
                  {allMetadata?.conditions?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameFR || c.nameEN || c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="edit-bought-at" className="text-[10px] font-black uppercase tracking-widest text-gray-500 ml-1">
                  {editForm.gifted ? "Date du cadeau (facultatif)" : "Date d'achat (facultatif)"}
                </label>
                <input
                  id="edit-bought-at"
                  type="date"
                  name="boughtAt"
                  value={editForm.boughtAt}
                  onChange={handleEditChange}
                  className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#10b981]"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="edit-notes" className="text-[10px] font-black uppercase tracking-widest text-gray-500 ml-1">
                  Observation (facultatif)
                </label>
                <textarea
                  id="edit-notes"
                  name="notes"
                  rows={3}
                  value={editForm.notes}
                  onChange={handleEditChange}
                  placeholder="Une info particulière sur ce vinyle..."
                  className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#10b981] resize-y"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="edit-edition-size" className="text-[10px] font-black uppercase tracking-widest text-gray-500 ml-1">
                    Exemplaires
                  </label>
                  <input
                    id="edit-edition-size"
                    type="number"
                    min="1"
                    name="editionSize"
                    value={editForm.editionSize}
                    onChange={handleEditChange}
                    placeholder="100"
                    className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#10b981]"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="edit-copy-number" className="text-[10px] font-black uppercase tracking-widest text-gray-500 ml-1">
                    N° exemplaire
                  </label>
                  <input
                    id="edit-copy-number"
                    type="text"
                    name="copyNumber"
                    value={editForm.copyNumber}
                    onChange={handleEditChange}
                    placeholder="4/10"
                    className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#10b981]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  { name: "signed", label: "Dédicassé" },
                  { name: "gifted", label: "Offert (cadeau)" },
                ].map(({ name, label }) => (
                  <label
                    key={name}
                    className="flex items-center gap-3 p-3 bg-white/5 rounded-xl border border-white/10 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      name={name}
                      checked={editForm[name as "signed" | "gifted"]}
                      onChange={handleEditChange}
                      className="w-5 h-5 rounded border-white/10 text-[#10b981] focus:ring-[#10b981] bg-black"
                    />
                    <span className="text-sm text-gray-300">{label}</span>
                  </label>
                ))}
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModaleEditAlbum(false)}
                  className="flex-1 px-4 py-3 bg-white/10 text-white font-bold rounded-xl hover:bg-white/20 transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={updatingEdit}
                  className="flex-1 px-4 py-3 bg-[#10b981] text-gray-950 font-bold rounded-xl hover:bg-amber-400 transition-colors disabled:opacity-50"
                >
                  {updatingEdit ? "..." : "Enregistrer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {modaleDeleteAlbum && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
          <div
            ref={deleteModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-vinyl-title"
            className="bg-white/5 w-full max-w-sm rounded-2xl border border-white/10 shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200"
          >
            <div className="flex justify-between items-center p-5 border-b border-white/10">
              <h2 id="delete-vinyl-title" className="text-lg font-bold text-white">Retirer du bac ?</h2>
              <button 
                onClick={() => setModaleDeleteAlbum(false)} 
                className="text-gray-400 hover:text-white transition-colors"
                aria-label="Fermer"
              >
                <IoCloseOutline size={24} aria-hidden />
              </button>
            </div>
            
            <div className="p-6 space-y-6">
              <p className="text-gray-300 text-center text-sm">
                Es-tu sûr de vouloir retirer <span className="text-white font-bold">{album?.title}</span> de ta collection personnelle ?
              </p>
              
              <div className="flex gap-3">
                <button
                  onClick={() => setModaleDeleteAlbum(false)}
                  className="flex-1 px-4 py-3 bg-gray-700 text-white font-bold rounded-xl hover:bg-gray-600 transition-colors"
                >
                  Garder
                </button>
                <button
                  onClick={submitDeleteUserAlbum}
                  className="flex-1 px-4 py-3 bg-red-500 text-white font-bold rounded-xl hover:bg-red-600 transition-colors shadow-lg shadow-red-500/20"
                >
                  Supprimer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MyAlbumDetails;
