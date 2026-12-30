import axios from "axios";
import { useEffect, useMemo, useRef, useState } from "react";
import Album from "../../components/Album";
import { useNavigate } from "react-router";
import type { AlbumData } from "../../types/album";
import { IoTrashOutline, IoCloseOutline } from "react-icons/io5";
import { ALBUM_GRID_CLASS } from "../../lib/layout.ts";
import AlphabetIndex from "../../components/AlphabetIndex/index.tsx";
import SearchFilter from "../../components/SearchFilter/index.tsx";
import SortBar from "../../components/SortBar/index.tsx";
import { matchesSearch } from "../../lib/search.ts";
import { useListUrlState } from "../../hooks/useListUrlState.ts";
import { useModalA11y } from "../../hooks/useModalA11y";
import {
  nextSort,
  sortAlbumsBy,
  groupAlbumsForSort,
  type SortKey,
} from "../../lib/sort.ts";

interface WishlistEntry extends AlbumData {
  wishlistId: string;
}

const MyWishlist = () => {
  const [userWishlist, setUserWishlist] = useState<WishlistEntry[]>([]);
  
  const [modaleDeleteFromWishlist, setModaleDeleteFromWishlist] =
    useState(false);
  const [albumToDelete, setAlbumToDelete] = useState<string | null>(null);
  const { sort, setSort, query, setQuery } = useListUrlState();
  const navigate = useNavigate();
  const deleteModalRef = useRef<HTMLDivElement>(null);

  useModalA11y(
    deleteModalRef,
    () => {
      setModaleDeleteFromWishlist(false);
      setAlbumToDelete(null);
    },
    modaleDeleteFromWishlist,
  );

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
  }, []);



  // Filtre de recherche : local, instantané, titre + artiste.
  const filteredWishlist = useMemo(
    () =>
      userWishlist.filter((item) =>
        matchesSearch(query, item.title, item.artist),
      ),
    [userWishlist, query],
  );

  const displayAlbums = useMemo(
    () =>
      sort
        ? sortAlbumsBy(filteredWishlist, sort, {
            title: (item) => item.title,
            artist: (item) => item.artist,
            year: (item) => item.releaseDate,
          })
        : filteredWishlist,
    [filteredWishlist, sort],
  );
  const groups = useMemo(
    () =>
      groupAlbumsForSort(displayAlbums, sort, {
        title: (item) => item.title,
        artist: (item) => item.artist,
      }),
    [displayAlbums, sort],
  );
  const showGroups = groups.length > 0;
  const handleSort = (key: SortKey) => setSort((current) => nextSort(current, key));

  const renderAlbumCard = (album: WishlistEntry) => (
    <div key={album.wishlistId} role="listitem" className="relative group">
      <Album
        id={album.id}
        title={album.title}
        artist={album.artist}
        cover={album.coverUrl}
        year={String(album.releaseDate)}
        color={album.color}
        editionSize={album.editionSize}
        variantLabel={album.vinylVariant?.nameFR || album.vinylVariant?.nameEN}
        href={`/album/${album.id}`}
        className="w-full"
        isListItem={false}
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
        <IoTrashOutline size={18} aria-hidden />
      </button>
    </div>
  );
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
          Tu as <span className="text-red-500 font-bold">{userWishlist.length}</span> album{userWishlist.length > 1 ? "s" : ""} qui te font envie.
        </div>
      </header>

      {userWishlist.length > 0 && (
        <SearchFilter
          value={query}
          onChange={setQuery}
          count={{ found: filteredWishlist.length, total: userWishlist.length }}
        />
      )}

      <SortBar sort={sort} onSort={handleSort} onReset={() => setSort(null)} />

      <section className="w-full">
        {userWishlist.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-500 space-y-4">
            <p className="italic">Ta liste d'envies est vide pour le moment.</p>
            <button
              onClick={() => navigate("/")}
              className="text-[#10b981] hover:underline font-medium"
            >
              Parcourir le catalogue →
            </button>
          </div>
        ) : filteredWishlist.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-500 space-y-4">
            <p className="italic text-center">
              Aucun résultat pour «{" "}
              <span className="text-white not-italic">{query}</span> ».
            </p>
            <button
              type="button"
              onClick={() => setQuery("")}
              className="text-[#10b981] hover:underline font-medium"
            >
              Effacer la recherche →
            </button>
          </div>
        ) : showGroups ? (
          <div className="flex flex-col-reverse gap-4 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1 space-y-8">
              {groups.map((group) => (
                <section
                  key={group.letter}
                  id={`letter-${group.letter}`}
                  className="scroll-mt-20"
                >
                  <h2 className="mb-3 border-b border-white/10 pb-1 text-lg font-black text-[#10b981]">
                    {group.letter}
                  </h2>
                  <div role="list" className={ALBUM_GRID_CLASS}>
                    {group.items.map(renderAlbumCard)}
                  </div>
                </section>
              ))}
            </div>
            <AlphabetIndex groups={groups} onSelect={scrollToLetter} />
          </div>
        ) : (
          <div role="list" className={ALBUM_GRID_CLASS}>
            {displayAlbums.map(renderAlbumCard)}
          </div>
        )}
      </section>

      {/* Modal Confirmation de suppression */}
      {modaleDeleteFromWishlist && albumToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div
            ref={deleteModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="wishlist-delete-title"
            className="bg-white/5 w-full max-w-sm rounded-2xl border border-white/10 shadow-2xl overflow-hidden"
          >
            <div className="flex justify-between items-center p-5 border-b border-white/10">
              <h2 id="wishlist-delete-title" className="text-lg font-bold text-white">Supprimer l'album ?</h2>
              <button 
                onClick={() => {
                  setModaleDeleteFromWishlist(false);
                  setAlbumToDelete(null);
                }} 
                className="text-gray-400 hover:text-white transition-colors"
                aria-label="Fermer"
              >
                <IoCloseOutline size={24} aria-hidden />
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
