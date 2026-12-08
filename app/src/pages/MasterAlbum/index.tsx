import axios from "axios";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  IoHeart,
  IoHeartOutline,
  IoLibraryOutline,
  IoCalendarOutline,
  IoDiscOutline,
  IoBarcodeOutline,
  IoCloseOutline
} from "react-icons/io5";
import { useUser } from "../../contexts/userContext";
import BackButton from "../../components/BackButton/index.tsx";

import useToast from "../../hooks/useToast";
import type { AlbumData } from "../../types/album";

import { useCollection } from "../../hooks/useCollection";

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
  const [albumAddedToCollection, setAlbumAddedToCollection] = useState({
    price: "",
    conditionId: "",
    gifted: false,
    editionSize: "",
    copyNumber: "",
    boughtAt: "",
    notes: "",
  });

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

  const getCatalog = async () => {
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_BACKEND_URL_DEV}/albums/${id}`,
        {
          withCredentials: true,
        },
      );
      setMasterAlbumDetails(response.data);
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
            alt={masterAlbumDetails?.title}
            className="w-full h-full object-cover"
          />
        </div>

        {/* Title / Artist */}
        <div className="text-center space-y-2">
          <button
            onClick={() => masterAlbumDetails?.title && navigate(`/versions/${encodeURIComponent(masterAlbumDetails.title)}`)}
            className="text-2xl sm:text-3xl font-bold leading-tight hover:text-[#10b981] transition-colors"
          >
            {masterAlbumDetails?.title}
          </button>
          <button
            onClick={() => masterAlbumDetails?.artist && navigate(`/artist/${encodeURIComponent(masterAlbumDetails.artist)}`)}
            className="text-[#10b981] font-semibold text-lg hover:underline block mx-auto"
          >
            {masterAlbumDetails?.artist}
          </button>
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
                  : "bg-[#10b981] text-white hover:bg-[#059669]"
              }`}
            >
              <IoLibraryOutline size={20} />
              <span className="text-sm">
                {ownedUserAlbumId ? "Dans ma collection" : "Posséder"}
              </span>
            </button>
            <button
              onClick={isWishlisted ? deleteAlbumFromWishlist : addAlbumToWishlist}
              className={`flex items-center justify-center gap-2 px-6 py-3 rounded-full font-bold transition-all shadow-lg ${
                isWishlisted
                ? "bg-red-500/20 text-red-500 border border-red-500/50 hover:bg-red-500/30"
                : "bg-white/10 text-white hover:bg-white/20 active:scale-95"
              }`}
            >
              {isWishlisted ? <IoHeart size={20} /> : <IoHeartOutline size={20} />}
              <span className="text-sm">{isWishlisted ? "En Wishlist" : "Wishlist"}</span>
            </button>
          </div>
        )}

        {/* Info */}
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-white/5 backdrop-blur-md p-5 rounded-2xl border border-white/10 flex items-start gap-4">
            <IoCalendarOutline className="text-[#10b981] mt-1 shrink-0" size={20} />
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wider font-bold">Année</p>
              <p className="text-gray-100">{masterAlbumDetails?.releaseDate || "Non précisée"}</p>
            </div>
          </div>
          <div className="bg-white/5 backdrop-blur-md p-5 rounded-2xl border border-white/10 flex items-start gap-4">
            <IoDiscOutline className="text-[#10b981] mt-1 shrink-0" size={20} />
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wider font-bold">Format</p>
              <p className="text-gray-100 uppercase">
                {masterAlbumDetails?.format?.name} {masterAlbumDetails?.format?.speed ? `(${masterAlbumDetails.format.speed} RPM)` : ""}
              </p>
            </div>
          </div>
          {masterAlbumDetails?.color && (
            <div className="bg-white/5 backdrop-blur-md p-5 rounded-2xl border border-white/10 flex items-start gap-4">
              <IoDiscOutline className="text-[#10b981] mt-1 shrink-0" size={20} />
              <div>
                <p className="text-xs text-gray-400 uppercase tracking-wider font-bold">Couleur</p>
                <p className="text-gray-100">{masterAlbumDetails.color}</p>
              </div>
            </div>
          )}
          {masterAlbumDetails?.editionSize != null && (
            <div className="bg-white/5 backdrop-blur-md p-5 rounded-2xl border border-white/10 flex items-start gap-4">
              <IoDiscOutline className="text-[#10b981] mt-1 shrink-0" size={20} />
              <div>
                <p className="text-xs text-gray-400 uppercase tracking-wider font-bold">Édition limitée</p>
                <p className="text-gray-100">{masterAlbumDetails.editionSize} exemplaires</p>
              </div>
            </div>
          )}
          <div className="bg-white/5 backdrop-blur-md p-5 rounded-2xl border border-white/10 flex items-start gap-4">
            <IoBarcodeOutline className="text-[#10b981] mt-1 shrink-0" size={20} />
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wider font-bold">Code-barre</p>
              <p className="text-gray-100 font-mono text-sm">{masterAlbumDetails?.barCode || "Non disponible"}</p>
            </div>
          </div>
        </div>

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
          <div className="bg-[#18181b] w-full max-w-sm rounded-2xl border border-white/10 shadow-2xl overflow-hidden">
            <div className="flex justify-between items-center p-5 border-b border-white/10">
              <h2 className="text-lg font-bold text-white">Ajouter à ma collection</h2>
              <button onClick={() => setModalAddAlbumToUserCollection(false)} className="text-gray-400 hover:text-white transition-colors">
                <IoCloseOutline size={24} />
              </button>
            </div>

            <form onSubmit={addAlbumToUserCollection} className="p-6 space-y-5">
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-300">Prix d'achat (€, hors port)</label>
                <input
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
                <label className="text-sm font-medium text-gray-300">État du disque</label>
                <select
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
                <label className="text-sm font-medium text-gray-300">Exemplaires de mon édition (facultatif)</label>
                <input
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
                <label className="text-sm font-medium text-gray-300">Numéro de mon exemplaire (facultatif)</label>
                <input
                  type="text"
                  name="copyNumber"
                  value={albumAddedToCollection.copyNumber}
                  onChange={changeDataAlbum}
                  placeholder="Ex : 4/10"
                  className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 focus:outline-none focus:border-[#10b981] text-white"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-300">
                  {albumAddedToCollection.gifted ? "Date du cadeau (facultatif)" : "Date d'achat (facultatif)"}
                </label>
                <input
                  type="date"
                  name="boughtAt"
                  value={albumAddedToCollection.boughtAt}
                  onChange={changeDataAlbum}
                  className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl p-3 focus:outline-none focus:border-[#10b981] text-white"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-300">Observation (facultatif)</label>
                <textarea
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

              <button type="submit" className="w-full bg-[#10b981] text-white font-bold py-4 rounded-xl hover:bg-[#059669] transition-colors shadow-lg mt-4">
                Confirmer l'ajout
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default MasterAlbum;
