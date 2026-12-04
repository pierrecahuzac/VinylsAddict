import axios from "axios";
import { useEffect, useMemo, useState } from "react";
import Album from "../../components/Album";
import { useNavigate } from "react-router";
import type { AlbumData } from "../../types/album";
import { IoTrashOutline, IoCloseOutline } from "react-icons/io5";
import { ALBUM_GRID_CLASS } from "../../lib/layout.ts";
import { groupAlbumsByInitial } from "../../lib/alphabet.ts";
import AlphabetIndex from "../../components/AlphabetIndex/index.tsx";
import { useCollection } from "../../hooks/useCollection.ts";

interface WishlistEntry extends AlbumData {
  wishlistId: string;
}

const MyWishlist = () => {
  const [userWishlist, setUserWishlist] = useState<WishlistEntry[]>([]);
  
  const [modaleDeleteFromWishlist, setModaleDeleteFromWishlist] =
    useState(false);
  const [albumToDelete, setAlbumToDelete] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    title: "",
    artist: "",
    year: "",
    styleId: "",
  });
  const { allMetadata, getAllMetadata } = useCollection();
  const navigate = useNavigate();

  const fetchUserWishlist = async () => {
    try {
      const result = await axios.get(
        `${import.meta.env.VITE_BACKEND_URL_DEV}/wishlists`,
        {
          withCredentials: true,
        },
      );

      setUserWishlist(Array.isArray(result.data) ? result.data : []);
    } catch (error) {
      console.error(
        "Erreur lors de la récupération de la liste d'envies",
        error,
      );
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchUserWishlist();
    getAllMetadata();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openAlbumDetails = (albumId: string) => {
    navigate(`/album/${albumId}`);
  };

  const artists = useMemo(
    () =>
      Array.from(
        new Set(
          userWishlist
            .map((item) => item.artist)
            .filter((artist): artist is string => Boolean(artist)),
        ),
      ).sort(
        (a, b) => a.localeCompare(b),
      ),
    [userWishlist],
  );
  const years = useMemo(
    () =>
      Array.from(
        new Set(
          userWishlist
            .map((item) => (item.releaseDate != null ? String(item.releaseDate) : ""))
            .filter(Boolean),
        ),
      ).sort((a, b) => Number(b) - Number(a)),
    [userWishlist],
  );

  const filteredAlbums = useMemo(() => {
    const title = filters.title.trim().toLowerCase();
    return userWishlist.filter((item) => {
      if (title && !item.title.toLowerCase().includes(title)) return false;
      if (filters.artist && item.artist !== filters.artist) return false;
      if (filters.year && String(item.releaseDate) !== filters.year) return false;
      if (filters.styleId && !(item.styles ?? []).some((s) => s.id === filters.styleId)) {
        return false;
      }
      return true;
    });
  }, [userWishlist, filters]);

  const hasFilters = Object.values(filters).some((value) => value !== "");
  const resetFilters = () =>
    setFilters({ title: "", artist: "", year: "", styleId: "" });
  const handleFilterChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const groups = groupAlbumsByInitial(filteredAlbums, (item) => item.title);
  const scrollToLetter = (letter: string) => {
    document
      .getElementById(`letter-${letter}`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const submitDeleteAlbumFromWishlist = async (
    e: React.MouseEvent<HTMLButtonElement>,
    albumId: string,
  ) => {
    e.preventDefault();
    if (!userWishlist) return;
    try {
      const result = await axios.delete(
        `${import.meta.env.VITE_BACKEND_URL_DEV}/wishlists/${albumId}`,
        {
          withCredentials: true,
        },
      );
      if (result.status === 200) {
        setModaleDeleteFromWishlist(false);
        setAlbumToDelete(null);
        await fetchUserWishlist();
      }
    } catch (error) {
      console.error("Erreur lors de la suppression de l'album :", error);
    }
  };

  return (
    <div className="p-4 flex flex-col gap-6 bg-[#0a0a0a] min-h-full">
      <header className="text-center space-y-2">
        <h1 className="text-3xl font-bold text-white">Ma Wishlist</h1>
        <div className="text-gray-400 text-sm">
          {hasFilters ? (
            <>
              <span className="text-red-500 font-bold">{filteredAlbums.length}</span> album{filteredAlbums.length > 1 ? "s" : ""} correspondent à ta recherche.
            </>
          ) : (
            <>
              Tu as <span className="text-red-500 font-bold">{userWishlist.length}</span> album{userWishlist.length > 1 ? "s" : ""} qui te font envie.
            </>
          )}
        </div>
      </header>

      <section className="rounded-2xl border border-white/10 bg-white/5 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="search"
            name="title"
            value={filters.title}
            onChange={handleFilterChange}
            placeholder="Album..."
            aria-label="Filtrer par album"
            className="w-full rounded-xl border border-white/10 bg-[#0a0a0a] p-3 text-sm text-white placeholder:text-gray-600 focus:border-[#8b5cf6] focus:outline-none"
          />
          <select
            name="artist"
            value={filters.artist}
            onChange={handleFilterChange}
            aria-label="Filtrer par artiste"
            className="w-full rounded-xl border border-white/10 bg-[#0a0a0a] p-3 text-sm text-white focus:border-[#8b5cf6] focus:outline-none"
          >
            <option value="">Tous les artistes</option>
            {artists.map((artist) => (
              <option key={artist} value={artist}>{artist}</option>
            ))}
          </select>
          <select
            name="year"
            value={filters.year}
            onChange={handleFilterChange}
            aria-label="Filtrer par année"
            className="w-full rounded-xl border border-white/10 bg-[#0a0a0a] p-3 text-sm text-white focus:border-[#8b5cf6] focus:outline-none"
          >
            <option value="">Toutes les années</option>
            {years.map((year) => (
              <option key={year} value={year}>{year}</option>
            ))}
          </select>
          <select
            name="styleId"
            value={filters.styleId}
            onChange={handleFilterChange}
            aria-label="Filtrer par style"
            className="w-full rounded-xl border border-white/10 bg-[#0a0a0a] p-3 text-sm text-white focus:border-[#8b5cf6] focus:outline-none"
          >
            <option value="">Tous les styles</option>
            {allMetadata?.styles?.map((style) => (
              <option key={style.id} value={style.id}>
                {style.nameFR || style.nameEN || style.name}
              </option>
            ))}
          </select>
        </div>
        {hasFilters && (
          <button
            onClick={resetFilters}
            className="mt-3 text-xs font-semibold text-[#8b5cf6] hover:underline"
          >
            Réinitialiser les filtres
          </button>
        )}
      </section>

      <main className="w-full">
        {filteredAlbums.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-500 space-y-4">
            <p className="italic">
              {hasFilters
                ? "Aucun album ne correspond à ces filtres."
                : "Ta liste d'envies est vide pour le moment."}
            </p>
            {hasFilters ? (
              <button
                onClick={resetFilters}
                className="text-[#8b5cf6] hover:underline font-medium"
              >
                Réinitialiser les filtres
              </button>
            ) : (
              <button
                onClick={() => navigate("/")}
                className="text-[#8b5cf6] hover:underline font-medium"
              >
                Parcourir le catalogue →
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col-reverse gap-4 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1 space-y-8">
              {groups.map((group) => (
                <section
                  key={group.letter}
                  id={`letter-${group.letter}`}
                  className="scroll-mt-20"
                >
                  <h2 className="mb-3 border-b border-white/10 pb-1 text-lg font-black text-[#8b5cf6]">
                    {group.letter}
                  </h2>
                  <div className={ALBUM_GRID_CLASS}>
                    {group.items.map((album) => (
                      <div key={album.wishlistId} className="relative group">
                        <Album
                          id={album.id}
                          title={album.title}
                          artist={album.artist}
                          cover={album.coverUrl}
                          year={String(album.releaseDate)}
                          onClick={() => openAlbumDetails(album.id)}
                          className="w-full"
                        />
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setAlbumToDelete(album.id);
                            setModaleDeleteFromWishlist(true);
                          }}
                          className="absolute top-2 right-2 p-2 bg-black/60 backdrop-blur-md text-gray-400 hover:text-red-500 rounded-lg opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-all z-10 border border-white/5"
                          aria-label="Supprimer de la wishlist"
                        >
                          <IoTrashOutline size={18} />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
            <AlphabetIndex groups={groups} onSelect={scrollToLetter} />
          </div>
        )}
      </main>

      {/* Modal Confirmation de suppression */}
      {modaleDeleteFromWishlist && albumToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-white/5 w-full max-w-sm rounded-2xl border border-white/10 shadow-2xl overflow-hidden">
            <div className="flex justify-between items-center p-5 border-b border-white/10">
              <h2 className="text-lg font-bold text-white">Supprimer l'album ?</h2>
              <button 
                onClick={() => {
                  setModaleDeleteFromWishlist(false);
                  setAlbumToDelete(null);
                }} 
                className="text-gray-400 hover:text-white transition-colors"
              >
                <IoCloseOutline size={24} />
              </button>
            </div>
            
            <div className="p-6 space-y-6">
              <p className="text-gray-300 text-center">
                Es-tu sûr de vouloir retirer cet album de ta wishlist ?
              </p>
              
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setModaleDeleteFromWishlist(false);
                    setAlbumToDelete(null);
                  }}
                  className="flex-1 px-4 py-3 bg-gray-700 text-white font-bold rounded-xl hover:bg-gray-600 transition-colors"
                >
                  Annuler
                </button>
                <button
                  onClick={(e) => submitDeleteAlbumFromWishlist(e, albumToDelete)}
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

export default MyWishlist;
