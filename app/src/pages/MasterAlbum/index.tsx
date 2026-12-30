import axios from "axios";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  IoHeart,
  IoHeartOutline,
  IoLibraryOutline,
  IoCalendarOutline,
  IoDiscOutline,
  IoBarcodeOutline,
  IoCloseOutline,
  IoCreateOutline,
  IoOpenOutline,
  IoTrashOutline,
  IoMusicalNotesOutline
} from "react-icons/io5";
import { useUser } from "../../contexts/userContext";
import BackButton from "../../components/BackButton/index.tsx";
import { AlbumEditModal, AlbumDeleteModal } from "../../components/AlbumModals";
import { translateColorToFr } from "../../lib/color";
import ColorSwatch from "../../components/ColorSwatch/index.tsx";
import OtherCopies from "../../components/OtherCopies/index.tsx";
import { formatReleaseDate } from "../../lib/releaseDate";
import { discogsReleaseUrl } from "../../lib/discogs";
import { IoTrendingUpOutline } from "react-icons/io5";

import useToast from "../../hooks/useToast";
import type { AlbumData } from "../../types/album";

import { useCollection } from "../../hooks/useCollection";
import { useModalA11y } from "../../hooks/useModalA11y";

// Prix estimé du vinyle sur la fiche catalogue (marché Discogs).
type MarketPrice = {
  albumId: string;
  value: number;
  currency: string;
  label: string;
  source: string;
  low?: number | null;
  high?: number | null;
  lastSold?: string | null;
  // Date de récupération du prix mémorisé en base (source "stored").
  at?: string | null;
};

const formatMarketPrice = (value: number, currency: string) => {
  try {
    return new Intl.NumberFormat("fr-FR", { style: "currency", currency }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
};

const MasterAlbum = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { userIsLogged } = useUser();
  const { allMetadata, getAllMetadata } = useCollection();
  const [masterAlbumDetails, setMasterAlbumDetails] =
    useState<AlbumData | null>(null);
  const { onError } = useToast();
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [ownedUserAlbumId, setOwnedUserAlbumId] = useState<string | null>(null);
  const [modalAddAlbumToUserCollection, setModalAddAlbumToUserCollection] =
    useState(false);
  const [marketPriceState, setMarketPriceState] = useState<MarketPrice | null>(
    null,
  );
  const [isFetchingPrice, setIsFetchingPrice] = useState(false);
  // Créateur ou admin de la fiche : édition / suppression du catalogue.
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [albumAddedToCollection, setAlbumAddedToCollection] = useState({
    price: "",
    conditionId: "",
    gifted: false,
    editionSize: "",
    copyNumber: "",
    boughtAt: "",
    notes: "",
  });
  const addToCollectionModalRef = useRef<HTMLDivElement>(null);

  useModalA11y(
    addToCollectionModalRef,
    () => setModalAddAlbumToUserCollection(false),
    modalAddAlbumToUserCollection,
  );

  const albumIsInUserWishlist = async () => {
    if (!userIsLogged) return false;
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_BACKEND_URL_DEV}/wishlists/albums/check/${id}`,
        {
          withCredentials: true,
        },
      );
      const wishlisted =
        response.data.wishlisted === true ||
        response.data.message === "Album présent dans la wishlist";
      setIsWishlisted(wishlisted);
      return wishlisted;
    } catch {
      setIsWishlisted(false);
      return false;
    }
  };
  const albumIsInUserCollection = async () => {
    if (!userIsLogged) return;
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_BACKEND_URL_DEV}/users/albums/check/${id}`,
        { withCredentials: true },
      );
      setOwnedUserAlbumId(response.data?.userAlbum?.id ?? null);
    } catch {
      // 404 = album pas encore dans la collection.
      setOwnedUserAlbumId(null);
    }
  };

  // Prix estimé (marché) : appelé une fois par fiche — sert aussi à
  // résoudre et mémoriser l'id Discogs si l'album n'en a pas encore.
  const fetchMarketPrice = async (albumId?: string) => {
    if (!albumId || !userIsLogged) return;
    setIsFetchingPrice(true);
    try {
      const res = await axios.get(
        `${import.meta.env.VITE_BACKEND_URL_DEV}/discogs/price`,
        { params: { albumId }, withCredentials: true },
      );
      const data = res.data;
      if (data?.discogsId) {
        setMasterAlbumDetails((prev) =>
          prev ? { ...prev, discogsId: data.discogsId } : prev,
        );
      }
      if (data?.available && typeof data.reference?.value === "number") {
        setMarketPriceState({
          albumId,
          value: data.reference.value,
          currency: data.currency || "EUR",
          label: data.reference.label || "",
          source: data.source || "",
          low: data.low ?? null,
          high: data.high ?? null,
          lastSold: data.lastSold || null,
          at: data.at ?? null,
        });
      }
    } catch {
      // Non connecté / erreur réseau : la fiche reste utilisable sans prix.
    } finally {
      setIsFetchingPrice(false);
    }
  };

  const getCatalog = async () => {
    try {
      setMarketPriceState(null);
      const response = await axios.get(
        `${import.meta.env.VITE_BACKEND_URL_DEV}/albums/${id}`,
        {
          withCredentials: true,
        },
      );
      setMasterAlbumDetails(response.data);
      // Prix estimé de la fiche (résout l'id Discogs au passage).
      void fetchMarketPrice(id);
      await Promise.all([albumIsInUserWishlist(), albumIsInUserCollection()]);
    } catch (error) {
      console.error("Erreur lors de la récupération des données", error);
    }
  };
  useEffect(() => {
    const fetchData = async () => {
      getCatalog();
      getAllMetadata();
    };
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, userIsLogged]);

  const addAlbumToWishlist = async () => {
    try {
      await axios.post(
        `${import.meta.env.VITE_BACKEND_URL_DEV}/wishlists/${id}`,
        {},
        {
          withCredentials: true,
        },
      );
      setIsWishlisted(true);
    } catch (error) {
      if (axios.isAxiosError(error)) {
        console.log(error.response?.data?.message);
      }
    }
  };

  const deleteAlbumFromWishlist = async () => {
    try {
      await axios.delete(
        `${import.meta.env.VITE_BACKEND_URL_DEV}/wishlists/${id}`,
        {
          withCredentials: true,
        },
      );
      setIsWishlisted(false);
    } catch (error) {
      if (axios.isAxiosError(error)) {
        console.log(error.response?.data?.message);
      }
    }
  };

  const addAlbumToUserCollection = async (
    e: React.SyntheticEvent<HTMLFormElement>,
  ) => {
    e.preventDefault();
    try {
      await axios.post(
        `${import.meta.env.VITE_BACKEND_URL_DEV}/collections/${id}`,
        {
          price: albumAddedToCollection.price,
          conditionId: albumAddedToCollection.conditionId,
          gifted: albumAddedToCollection.gifted,
          editionSize: albumAddedToCollection.editionSize
            ? Number(albumAddedToCollection.editionSize)
            : null,
          copyNumber: albumAddedToCollection.copyNumber
            ? albumAddedToCollection.copyNumber.trim()
            : null,
          boughtAt: albumAddedToCollection.boughtAt || null,
          notes: albumAddedToCollection.notes.trim() || null,
        },
        {
          withCredentials: true,
        },
      );
      setModalAddAlbumToUserCollection(false);
      await getCatalog();
    } catch (error) {
      if (axios.isAxiosError(error)) {
        onError(error.response?.data?.message || "Une erreur est survenue");
      }
    }
  };

  const changeDataAlbum = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    const { name, value, type } = e.target;
    if (type === "checkbox") {
      const checked = (e.target as HTMLInputElement).checked;
      setAlbumAddedToCollection((prev) => ({ ...prev, [name]: checked }));
      return;
    }
    setAlbumAddedToCollection((prev) => ({
      ...prev,
      [name]: value,
      ...(name === "price" && (value === "0" || value === "0.0" || value === "0.00")
        ? { gifted: true }
        : {}),
    }));
  };

  // Fiche Discogs de la pression (masquée si l'id n'est pas encore connu).
  const discogsUrl = discogsReleaseUrl(masterAlbumDetails?.discogsId);
  // Prix estimé seulement si celui en mémoire correspond bien à la fiche
  // affichée (protège des réponses qui arrivent après une navigation).
  const marketPrice =
    marketPriceState?.albumId === id ? marketPriceState : null;

  return (
    <div className="relative min-h-0 text-white pb-6">
      {/* Blurred backdrop */}
      <div
        className="fixed inset-0 -z-10 scale-110 blur-3xl opacity-40"
        style={{
          backgroundImage: `url(${masterAlbumDetails?.coverUrl || "/placeholder.jpg"})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />
      <div className="fixed inset-0 -z-10 bg-black/70" />

      <div className="relative z-10 p-6 space-y-8 max-w-3xl mx-auto w-full flex flex-col items-center">
        <div className="w-full">
          <BackButton />
        </div>

        {/* Artwork */}
        <div className="w-64 h-64 sm:w-72 sm:h-72 rounded-3xl overflow-hidden shadow-2xl ring-1 ring-white/10 shrink-0">
          <img
            src={masterAlbumDetails?.coverUrl || "/placeholder.jpg"}
            alt={`Pochette de ${masterAlbumDetails?.title ?? "l'album"}`}
            className="w-full h-full object-cover"
          />
        </div>

        {/* Title / Artist */}
        <div className="text-center space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold leading-tight">
            <button
              onClick={() => masterAlbumDetails?.title && navigate(`/versions/${encodeURIComponent(masterAlbumDetails.title)}`)}
              className="hover:text-[#10b981] transition-colors"
            >
              {masterAlbumDetails?.title}
            </button>
          </h1>
          <p className="text-[#10b981] font-semibold text-lg">
            <button
              onClick={() => masterAlbumDetails?.artist && navigate(`/artist/${encodeURIComponent(masterAlbumDetails.artist)}`)}
              className="hover:underline"
            >
              {masterAlbumDetails?.artist}
            </button>
          </p>
        </div>

        {/* Actions */}
        {userIsLogged && (
          <div className="flex flex-wrap justify-center gap-3 w-full">
            <button
              onClick={() =>
                ownedUserAlbumId
                  ? navigate(`/collection/album/${ownedUserAlbumId}`)
                  : setModalAddAlbumToUserCollection(true)
              }
              className={`flex items-center justify-center gap-2 px-6 py-3 rounded-full font-bold transition-all shadow-lg active:scale-95 ${
                ownedUserAlbumId
                  ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/50 hover:bg-emerald-500/30"
                  : "bg-[#10b981] text-gray-950 hover:bg-[#059669]"
              }`}
            >
              <IoLibraryOutline size={20} aria-hidden />
              <span className="text-sm">
                {ownedUserAlbumId ? "Dans ma collection" : "Posséder"}
              </span>
            </button>
            <button
              onClick={isWishlisted ? deleteAlbumFromWishlist : addAlbumToWishlist}
              className={`flex items-center justify-center gap-2 px-6 py-3 rounded-full font-bold transition-all shadow-lg ${
                isWishlisted
                ? "bg-red-500/20 text-red-400 border border-red-500/50 hover:bg-red-500/30"
                : "bg-white/10 text-white hover:bg-white/20 active:scale-95"
              }`}
            >
              {isWishlisted ? <IoHeart size={20} aria-hidden /> : <IoHeartOutline size={20} aria-hidden />}
              <span className="text-sm">{isWishlisted ? "En Wishlist" : "Wishlist"}</span>
            </button>
          </div>
        )}

        {/* Créateur / admin : édition et suppression de la fiche */}
        {masterAlbumDetails?.isOwner && (
          <div className="flex flex-wrap justify-center gap-3 w-full">
            <button
              onClick={() => setIsEditOpen(true)}
              className="flex items-center justify-center gap-2 px-5 py-2 rounded-full text-sm font-bold border border-white/15 text-gray-300 hover:bg-white/10 hover:text-white transition-all"
            >
              <IoCreateOutline size={16} aria-hidden />
              Modifier la fiche
            </button>
            <button
              onClick={() => setIsDeleteOpen(true)}
              className="flex items-center justify-center gap-2 px-5 py-2 rounded-full text-sm font-bold border border-red-500/30 text-red-400 hover:bg-red-500/10 transition-all"
            >
              <IoTrashOutline size={16} aria-hidden />
              Supprimer
            </button>
          </div>
        )}

        {/* Prix estimé (marché Discogs) */}
        {(isFetchingPrice || marketPrice) && (
          <div
            data-testid="market-price"
            className="w-full rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 space-y-1"
          >
            {isFetchingPrice ? (
              <p role="status" className="text-center text-sm text-gray-400">
                Estimation du prix…
              </p>
            ) : marketPrice ? (
              <>
                <p className="flex items-center justify-center gap-1 text-[10px] font-black uppercase tracking-widest text-amber-400/80">
                  <IoTrendingUpOutline size={12} aria-hidden />
                  {marketPrice.source === "marketplace"
                    ? "Prix demandé (marketplace)"
                    : "Prix estimé (marché)"}
                </p>
                <p className="text-center text-2xl font-bold text-amber-400">
                  {formatMarketPrice(marketPrice.value, marketPrice.currency)}
                </p>
                <p className="text-center text-[11px] text-gray-400">
                  {marketPrice.source === "release_page"
                    ? "Prix moyen des ventes"
                    : marketPrice.source === "marketplace"
                      ? `${marketPrice.label} · prix demandés, pas des ventes`
                      : marketPrice.source === "stored"
                        ? `Dernier prix connu${
                            marketPrice.at
                              ? ` · ${new Date(marketPrice.at).toLocaleDateString("fr-FR")}`
                              : ""
                          } · Discogs indisponible`
                        : `Estimation · ${marketPrice.label}`}
                </p>
                {marketPrice.low != null && marketPrice.high != null && (
                  <p className="text-center text-[11px] text-gray-500">
                    de {formatMarketPrice(marketPrice.low, marketPrice.currency)} à{" "}
                    {formatMarketPrice(marketPrice.high, marketPrice.currency)}
                  </p>
                )}
                {marketPrice.lastSold && (
                  <p className="text-center text-[11px] text-gray-600">
                    Dernière vente : {marketPrice.lastSold}
                  </p>
                )}
                {discogsUrl && (
                  <p className="text-center">
                    <a
                      href={discogsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-gray-500 underline-offset-2 hover:text-amber-400 hover:underline"
                    >
                      Source : Discogs ↗
                    </a>
                  </p>
                )}
              </>
            ) : null}
          </div>
        )}

        {/* Info */}
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-white/5 backdrop-blur-md p-5 rounded-2xl border border-white/10 flex items-start gap-4">
            <IoCalendarOutline className="text-[#10b981] mt-1 shrink-0" size={20} aria-hidden />
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wider font-bold">Date de sortie</p>
              <p className="text-gray-100">
                {(masterAlbumDetails && formatReleaseDate(masterAlbumDetails)) || "Non précisée"}
              </p>
            </div>
          </div>
          <div className="bg-white/5 backdrop-blur-md p-5 rounded-2xl border border-white/10 flex items-start gap-4">
            <IoDiscOutline className="text-[#10b981] mt-1 shrink-0" size={20} aria-hidden />
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wider font-bold">Format</p>
              <p className="text-gray-100 uppercase">
                {masterAlbumDetails?.format?.name} {masterAlbumDetails?.format?.speed ? `(${masterAlbumDetails.format.speed} RPM)` : ""}
              </p>
            </div>
          </div>
          <div className="bg-white/5 backdrop-blur-md p-5 rounded-2xl border border-white/10 flex items-start gap-4">
            <IoMusicalNotesOutline className="text-[#10b981] mt-1 shrink-0" size={20} aria-hidden />
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wider font-bold">Style</p>
              <p className="text-gray-100">
                {masterAlbumDetails?.styles?.length
                  ? masterAlbumDetails.styles.map((s) => s.nameFR || s.name).join(", ")
                  : "Non précisé"}
              </p>
              {masterAlbumDetails?.genres?.length ? (
                <p className="text-xs text-gray-500 mt-0.5">
                  Genre : {masterAlbumDetails.genres.map((g) => g.nameFR || g.name).join(", ")}
                </p>
              ) : null}
            </div>
          </div>
          {masterAlbumDetails?.color && (
            <div className="bg-white/5 backdrop-blur-md p-5 rounded-2xl border border-white/10 flex items-start gap-4">
              <IoDiscOutline className="text-[#10b981] mt-1 shrink-0" size={20} aria-hidden />
              <div>
                <p className="text-xs text-gray-400 uppercase tracking-wider font-bold">Couleur</p>
                <p className="text-gray-100 inline-flex items-center gap-2">
                  <ColorSwatch color={masterAlbumDetails.color} />
                  {translateColorToFr(masterAlbumDetails.color)}
                </p>
              </div>
            </div>
          )}
          {masterAlbumDetails?.editionSize != null && (
            <div className="bg-white/5 backdrop-blur-md p-5 rounded-2xl border border-white/10 flex items-start gap-4">
              <IoDiscOutline className="text-[#10b981] mt-1 shrink-0" size={20} aria-hidden />
              <div>
                <p className="text-xs text-gray-400 uppercase tracking-wider font-bold">Édition limitée</p>
                <p className="text-gray-100">{masterAlbumDetails.editionSize} exemplaires</p>
              </div>
            </div>
          )}
          <div className="bg-white/5 backdrop-blur-md p-5 rounded-2xl border border-white/10 flex items-start gap-4">
            <IoBarcodeOutline className="text-[#10b981] mt-1 shrink-0" size={20} aria-hidden />
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wider font-bold">Code-barre</p>
              <p className="text-gray-100 font-mono text-sm">{masterAlbumDetails?.barCode || "Non disponible"}</p>
            </div>
          </div>
          {discogsUrl && (
            <a
              href={discogsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group bg-white/5 backdrop-blur-md p-5 rounded-2xl border border-white/10 flex items-start gap-4 hover:border-[#10b981]/50 hover:bg-white/10 transition-all"
            >
              <IoOpenOutline className="text-[#10b981] mt-1 shrink-0" size={20} aria-hidden />
              <div>
                <p className="text-xs text-gray-400 uppercase tracking-wider font-bold">Discogs</p>
                <p className="text-[#10b981] font-medium group-hover:underline">Voir la fiche ↗</p>
              </div>
            </a>
          )}
        </div>

        <OtherCopies title={masterAlbumDetails?.title} currentId={masterAlbumDetails?.id} />

        {/* Tags */}
        <div className="flex flex-wrap justify-center gap-2">
          {masterAlbumDetails?.genres?.map((g) => (
            <span key={g.id} className="bg-white/10 text-gray-300 text-[10px] px-3 py-1 rounded-full uppercase font-bold tracking-tight">
              {g.nameFR || g.name}
            </span>
          ))}
          {masterAlbumDetails?.styles?.map((s) => (
            <span key={s.id} className="bg-[#10b981]/20 text-[#10b981] border border-[#10b981]/30 text-[10px] px-3 py-1 rounded-full uppercase font-bold tracking-tight">
              {s.nameFR || s.name}
            </span>
          ))}
        </div>
      </div>

      {/* Modal */}
      {modalAddAlbumToUserCollection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div
            ref={addToCollectionModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-to-collection-title"
            className="bg-[#18181b] w-full max-w-sm rounded-2xl border border-white/10 shadow-2xl overflow-hidden"
          >
            <div className="flex justify-between items-center p-5 border-b border-white/10">
              <h2 id="add-to-collection-title" className="text-lg font-bold text-white">Ajouter à ma collection</h2>
              <button
                onClick={() => setModalAddAlbumToUserCollection(false)}
                className="text-gray-400 hover:text-white transition-colors"
                aria-label="Fermer"
              >
                <IoCloseOutline size={24} aria-hidden />
              </button>
            </div>

            <form onSubmit={addAlbumToUserCollection} className="p-6 space-y-5">
              <div className="space-y-2">
                <label htmlFor="add-price" className="text-sm font-medium text-gray-300">Prix d'achat (€, hors port)</label>
                <input
                  id="add-price"
                  type="number"
                  min="0"
                  max="20000000"
                  step="0.01"
                  name="price"
                  value={albumAddedToCollection.price}
                  onChange={changeDataAlbum}
                  placeholder="20.00"
                  className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 focus:outline-none focus:border-[#10b981] text-white"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="add-condition" className="text-sm font-medium text-gray-300">État du disque</label>
                <select
                  id="add-condition"
                  name="conditionId"
                  value={albumAddedToCollection.conditionId}
                  onChange={changeDataAlbum}
                  required
                  className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 focus:outline-none focus:border-[#10b981] text-white"
                >
                  <option value="">-- Choisir un état --</option>
                  {allMetadata?.conditions?.map((c: { id: string; nameFR?: string; name?: string }) => (
                    <option key={c.id} value={c.id}>
                      {c.nameFR || c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label htmlFor="add-edition-size" className="text-sm font-medium text-gray-300">Exemplaires de mon édition (facultatif)</label>
                <input
                  id="add-edition-size"
                  type="number"
                  min="1"
                  name="editionSize"
                  value={albumAddedToCollection.editionSize}
                  onChange={changeDataAlbum}
                  placeholder="100"
                  className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 focus:outline-none focus:border-[#10b981] text-white"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="add-copy-number" className="text-sm font-medium text-gray-300">Numéro de mon exemplaire (facultatif)</label>
                <input
                  id="add-copy-number"
                  type="text"
                  name="copyNumber"
                  value={albumAddedToCollection.copyNumber}
                  onChange={changeDataAlbum}
                  placeholder="Ex : 4/10"
                  className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 focus:outline-none focus:border-[#10b981] text-white"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="add-bought-at" className="text-sm font-medium text-gray-300">
                  {albumAddedToCollection.gifted ? "Date du cadeau (facultatif)" : "Date d'achat (facultatif)"}
                </label>
                <input
                  id="add-bought-at"
                  type="date"
                  name="boughtAt"
                  value={albumAddedToCollection.boughtAt}
                  onChange={changeDataAlbum}
                  className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 focus:outline-none focus:border-[#10b981] text-white"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="add-notes" className="text-sm font-medium text-gray-300">Observation (facultatif)</label>
                <textarea
                  id="add-notes"
                  name="notes"
                  rows={3}
                  value={albumAddedToCollection.notes}
                  onChange={changeDataAlbum}
                  placeholder="Une info particulière sur ce vinyle..."
                  className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 focus:outline-none focus:border-[#10b981] text-white resize-y"
                />
              </div>

              <label className="flex items-center gap-3 p-3 bg-[#0a0a0a]/60 rounded-xl border border-white/10 cursor-pointer group">
                <input
                  type="checkbox"
                  name="gifted"
                  checked={albumAddedToCollection.gifted}
                  onChange={changeDataAlbum}
                  className="w-5 h-5 rounded border-white/10 text-[#10b981] focus:ring-[#10b981] bg-black"
                />
                <span className="text-sm font-medium text-gray-300 group-hover:text-white transition-colors">Offert (cadeau)</span>
              </label>

              <button type="submit" className="w-full bg-[#10b981] text-gray-950 font-bold py-4 rounded-xl hover:bg-[#059669] transition-colors shadow-lg mt-4">
                Confirmer l'ajout
              </button>
            </form>
          </div>
        </div>
      )}

      {isEditOpen && masterAlbumDetails && (
        <AlbumEditModal
          album={masterAlbumDetails}
          onClose={() => setIsEditOpen(false)}
          onSaved={getCatalog}
        />
      )}

      {isDeleteOpen && masterAlbumDetails && (
        <AlbumDeleteModal
          album={masterAlbumDetails}
          onClose={() => setIsDeleteOpen(false)}
          onDeleted={() => navigate("/")}
        />
      )}
    </div>
  );
};

export default MasterAlbum;
