import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type SyntheticEvent,
} from "react";
import { Link } from "react-router";
import axios from "axios";

import { useListUrlState } from "../../hooks/useListUrlState.ts";
import { useCollection } from "../../hooks/useCollection.ts";
import { useUser } from "../../contexts/userContext.tsx";

import Album from "../../components/Album/index.tsx";
import Modale from "../../components/Modale/index.tsx";
import { IoAddOutline, IoChevronBack, IoChevronForward, IoTimeOutline } from "react-icons/io5";
import AddAlbumFab from "../../components/AddAlbumFab/index.tsx";
import AlphabetIndex from "../../components/AlphabetIndex/index.tsx";
import Shelf from "../../components/Shelf/index.tsx";
import SearchFilter from "../../components/SearchFilter/index.tsx";
import SortBar from "../../components/SortBar/index.tsx";
import { matchesSearch } from "../../lib/search.ts";
import {
  nextSort,
  groupAlbumsForSort,
  isLetterGroupable,
  type SortKey,
} from "../../lib/sort.ts";
import Pagination from "../../components/Pagination/index.tsx";

import type { AlbumState, AlbumData, UserAlbumData } from "../../types/album.ts";

const initialAlbumState: AlbumState = {
  artist: "",
  title: "",
  year: "",
  releaseMonth: "",
  releaseDay: "",
  genreId: "",
  conditionId: "",
  variantId: "",
  formatId: "",
  price: "",
  gifted: false,
  coverUrl: "",
  color: "",
  styleId: "",
  trackCount: "",
  diskCount: "",
  editionSize: "",
  copyNumber: "",
  boughtAt: "",
  notes: "",
  discogsId: null,
};

const Catalog = () => {
  const { albums, albumsTotal, isLoading, getAllAlbums, getAllMetadata, allMetadata } =
    useCollection<AlbumData>("albums");
  const { userIsLogged } = useUser();
  const [modaleAddNewAlbum, setModaleAddNewAlbum] = useState(false);

  const [album, setAlbum] = useState<AlbumState>(initialAlbumState);
  const [addAlbumToCollection, setAddAlbumToCollection] = useState(false);
  const { sort, setSort, query, setQuery } = useListUrlState();
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(24);
  const carouselRef = useRef<HTMLDivElement>(null);
  const [wishlistAlbumIds, setWishlistAlbumIds] = useState<Set<string>>(new Set());
  const [ownedAlbumIds, setOwnedAlbumIds] = useState<Set<string>>(new Set());

  const changeDataAlbum = (
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    const { name, value, type } = e.target;
    if (type === "checkbox") {
      const checked = (e.target as HTMLInputElement).checked;
      setAlbum((prev) => ({ ...prev, [name]: checked }));
      return;
    }
    setAlbum((prev) => ({
      ...prev,
      [name]: value,
      ...(name === "price" && (value === "0" || value === "0.0" || value === "0.00")
        ? { gifted: true }
        : {}),
    }));
  };

  const ALL_ALBUMS_TAKE = 200;

  // Index par lettre OU recherche active ⇒ on charge toute la liste
  // (comme en A–Z par défaut) : sinon les groupes et le filtre ne
  // couvriraient qu'une page.
  const fullList = isLetterGroupable(sort) || query.trim().length > 0;

  const loadAlbums = (targetPage?: number) =>
    getAllAlbums({
      take: fullList ? ALL_ALBUMS_TAKE : pageSize,
      skip: fullList ? 0 : (targetPage ?? page) * pageSize,
      sort: sort?.key,
      order: sort?.direction,
    });

  useEffect(() => {
    loadAlbums();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, sort, query]);

  const fetchUserWishlist = async () => {
    if (!userIsLogged) return;
    try {
      const result = await axios.get(
        `${import.meta.env.VITE_BACKEND_URL_DEV}/wishlists`,
        {
          withCredentials: true,
        },
      );
      const entries: AlbumData[] = Array.isArray(result.data) ? result.data : [];
      setWishlistAlbumIds(
        new Set(entries.map((entry) => entry.id).filter((id) => Boolean(id))),
      );
    } catch (error) {
      console.error("Erreur wishlist:", error);
      setWishlistAlbumIds(new Set());
    }
  };

  const fetchUserCollection = async () => {
    if (!userIsLogged) return;
    try {
      const result = await axios.get(
        `${import.meta.env.VITE_BACKEND_URL_DEV}/users/albums`,
        {
          withCredentials: true,
        },
      );
      const entries: UserAlbumData[] = Array.isArray(result.data?.allUserAlbums)
        ? result.data.allUserAlbums
        : [];
      setOwnedAlbumIds(
        new Set(entries.map((entry) => entry.album?.id).filter((id) => Boolean(id))),
      );
    } catch (error) {
      console.error("Erreur collection:", error);
      setOwnedAlbumIds(new Set());
    }
  };

  useEffect(() => {
    if (!userIsLogged) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchUserWishlist();
    fetchUserCollection();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userIsLogged]);

  const toggleWishlistAlbum = async (albumId: string) => {
    if (!userIsLogged) return;
    const isWishlisted = wishlistAlbumIds.has(albumId);
    try {
      if (isWishlisted) {
        const result = await axios.delete(
          `${import.meta.env.VITE_BACKEND_URL_DEV}/wishlists/${albumId}`,
          {
            withCredentials: true,
          },
        );
        if (result.status === 200) {
          setWishlistAlbumIds((prev) => {
            const next = new Set(prev);
            next.delete(albumId);
            return next;
          });
        }
      } else {
        await axios.post(
          `${import.meta.env.VITE_BACKEND_URL_DEV}/wishlists/${albumId}`,
          {},
          {
            withCredentials: true,
          },
        );
        // 200 = ajouté, 404 = déjà présent dans la wishlist.
        setWishlistAlbumIds((prev) => {
          const next = new Set(prev);
          next.add(albumId);
          return next;
        });
      }
    } catch (error) {
      console.error("Erreur wishlist:", error);
    }
  };

  const submitNewAlbum = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();

    const payload = {
      ...album,
      year: album.year ? Number(album.year) : null,
      releaseMonth: album.releaseMonth ? Number(album.releaseMonth) : null,
      releaseDay: album.releaseDay ? Number(album.releaseDay) : null,
      price: album.price !== "" && album.price !== null && album.price !== undefined ? Number(album.price) : null,
      trackCount: album.trackCount ? Number(album.trackCount) : null,
      diskCount: album.diskCount ? Number(album.diskCount) : null,
      editionSize: album.editionSize ? Number(album.editionSize) : null,
      copyNumber: album.copyNumber ? album.copyNumber.trim() : null,
      boughtAt: album.boughtAt || null,
      notes: album.notes?.trim() || null,
      addAlbumToCollection,
      gifted: album.gifted === true,
    };

    try {
      await axios.post(
        `${import.meta.env.VITE_BACKEND_URL_DEV}/albums`,
        payload,
        { withCredentials: true },
      );
      setAlbum(initialAlbumState);
      setModaleAddNewAlbum(false);
      loadAlbums(0);
    } catch (error) {
      console.error("Erreur création album:", error);
    }
  };


  const openModaleAddNewAlbum = () => {
    getAllMetadata();
    setModaleAddNewAlbum(true);
  };

  const displayAlbums = useMemo(
    () =>
      albums.filter((item) => matchesSearch(query, item.title, item.artist)),
    [albums, query],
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
  const handleSort = (key: SortKey) => {
    setSort((current) => nextSort(current, key));
    setPage(0);
  };
  const scrollToLetter = (letter: string) => {
    document
      .getElementById(`letter-${letter}`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const scrollCarousel = (direction: number) => {
    const el = carouselRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <div className="p-4 flex flex-col gap-6 max-w-6xl mx-auto w-full">
      <header className="text-center space-y-2">
        <h1 className="text-3xl font-bold text-white tracking-tight">
          Catalogue
        </h1>
        <div className="text-gray-400 text-sm font-medium">
          {sort ? (
            <>
              Il y a{" "}
              <span className="text-[#10b981] font-bold">
                {albumsTotal ?? albums.length}
              </span>{" "}
              album{albumsTotal && albumsTotal > 1 ? "s" : ""} au total dans le catalogue.
            </>
          ) : (
            <>
              Il y a{" "}
              <span className="text-[#10b981] font-bold">{albums.length}</span>{" "}
              album{albums.length > 1 ? "s" : ""} dans les derniers ajouts.
            </>
          )}
        </div>
      </header>

      <SearchFilter
        value={query}
        onChange={setQuery}
        count={{ found: displayAlbums.length, total: albums.length }}
      />

      <SortBar
        sort={sort}
        onSort={handleSort}
        onReset={() => {
          setSort(null);
          setPage(0);
        }}
      />

      <section className="w-full">
        {isLoading && (
          <div className="flex justify-center py-10">
            <p role="status" className="text-[#10b981] animate-pulse font-medium">
              Ouverture des bacs...
            </p>
          </div>
        )}
        {!isLoading && albums.length > 0 && displayAlbums.length === 0 && (
          <div className="text-center text-gray-500 py-10 italic space-y-3">
            <p>
              Aucun résultat pour «{" "}
              <span className="text-white not-italic">{query}</span> ».
            </p>
            <button
              type="button"
              onClick={() => setQuery("")}
              className="mx-auto text-[#10b981] not-italic hover:underline font-medium"
            >
              Effacer la recherche →
            </button>
          </div>
        )}
        {!isLoading && albums.length === 0 && (
          <div className="text-center text-gray-500 py-10 italic space-y-3">
            <p>Aucun album dans les derniers ajouts.</p>
            {userIsLogged && (
              <button
                onClick={openModaleAddNewAlbum}
                className="mx-auto flex items-center gap-2 rounded-full border border-[#10b981]/40 px-4 py-2 text-sm font-semibold text-[#10b981] not-italic transition-colors hover:bg-[#10b981]/10"
              >
                <IoAddOutline size={18} aria-hidden />
                Ajouter un vinyle
              </button>
            )}
          </div>
        )}
        {!isLoading && albums.length > 0 && (
          <section className="space-y-3 rounded-2xl border border-[#10b981]/20 bg-[#10b981]/5 p-4">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="flex items-center gap-2 text-lg font-bold text-white tracking-tight">
                <IoTimeOutline className="text-[#10b981]" aria-hidden />
                Récemment ajoutés
              </h2>
              <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">
                Nouveautés
              </span>
            </div>
            <div className="relative">
              <div
                ref={carouselRef}
                role="region"
                aria-label="Albums récemment ajoutés"
                tabIndex={0}
                className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory scrollbar-hide"
              >
              {albums.slice(0, 10).map((item: AlbumData) => (
                <Link
                  key={`carousel-${item.id}`}
                  to={`/album/${item.id}`}
                  className="snap-start shrink-0 w-36 group"
                >
                  <div className="aspect-square w-full overflow-hidden rounded-2xl bg-white/5 shadow-lg ring-1 ring-white/5 transition-transform group-hover:scale-[1.02]">
                    <img
                      src={item.coverUrl || "/placeholder.jpg"}
                      alt={`Pochette de ${item.title}`}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      loading="lazy"
                    />
                  </div>
                  <p className="mt-2 text-xs font-semibold text-white line-clamp-1 group-hover:text-[#10b981]">
                    {item.title}
                  </p>
                  <p className="text-[10px] text-gray-400 truncate">{item.artist}</p>
                </Link>
              ))}
              </div>
              {/* Overlay limité à la hauteur des pochettes (w-36 = h-36) pour centrer les flèches verticalement sur les images */}
              <div className="pointer-events-none absolute inset-x-2 top-0 z-10 flex h-36 items-center justify-between">
                <button
                  type="button"
                  onClick={() => scrollCarousel(-1)}
                  aria-label="Faire défiler les albums précédents"
                  className="pointer-events-auto flex items-center justify-center w-9 h-9 rounded-full bg-[#0a0a0a]/80 backdrop-blur border border-white/10 text-[#10b981] hover:text-white transition-colors"
                >
                  <IoChevronBack size={20} aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => scrollCarousel(1)}
                  aria-label="Faire défiler les albums suivants"
                  className="pointer-events-auto flex items-center justify-center w-9 h-9 rounded-full bg-[#0a0a0a]/80 backdrop-blur border border-white/10 text-[#10b981] hover:text-white transition-colors"
                >
                  <IoChevronForward size={20} aria-hidden />
                </button>
              </div>
            </div>
          </section>
        )}

        <h2 className="mt-6 text-lg font-bold text-white tracking-tight">Tous les albums</h2>
        {showGroups ? (
          <div className="flex flex-col-reverse gap-4 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1 space-y-8">
              {groups.map((group) => (
                <section
                  key={group.letter}
                  id={`letter-${group.letter}`}
                  className="scroll-mt-20"
                >
                  <h3 className="mb-3 border-b border-white/10 pb-1 text-lg font-black text-[#10b981]">
                    {group.letter}
                  </h3>
                  <div role="list" className="flex flex-col gap-1">
                    {group.items.map((item: AlbumData) => (
                      <Album variant="row"
                        id={item.id}
                        key={item.id}
                        title={item.title}
                        artist={item.artist}
                        cover={item.coverUrl}
                        year={String(item.releaseDate)}
                        color={item.color}
                        editionSize={item.editionSize}
                        variantLabel={item.vinylVariant?.nameFR || item.vinylVariant?.nameEN}
                        isWishlisted={userIsLogged && wishlistAlbumIds.has(item.id)}
                        onToggleWishlist={userIsLogged ? toggleWishlistAlbum : undefined}
                        isOwned={userIsLogged && ownedAlbumIds.has(item.id)}
                        href={`/album/${item.id}`}
                        className="w-full"
                      />
                    ))}
                  </div>
                  <Shelf />
                </section>
              ))}
            </div>
            <AlphabetIndex groups={groups} onSelect={scrollToLetter} />
          </div>
        ) : (
          <>
            <div role="list" className="flex flex-col gap-1">
              {displayAlbums.map((item: AlbumData) => (
                <Album variant="row"
                  id={item.id}
                  key={item.id}
                  title={item.title}
                  artist={item.artist}
                  cover={item.coverUrl}
                  year={String(item.releaseDate)}
                  color={item.color}
                  editionSize={item.editionSize}
                  variantLabel={item.vinylVariant?.nameFR || item.vinylVariant?.nameEN}
                  isWishlisted={userIsLogged && wishlistAlbumIds.has(item.id)}
                  onToggleWishlist={userIsLogged ? toggleWishlistAlbum : undefined}
                  isOwned={userIsLogged && ownedAlbumIds.has(item.id)}
                  href={`/album/${item.id}`}
                  className="w-full"
                />
              ))}
            </div>
            <Pagination
              page={page}
              pageSize={pageSize}
              total={albumsTotal ?? albums.length}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(0);
              }}
            />
          </>
        )}
      </section>

      {userIsLogged && <AddAlbumFab onClick={openModaleAddNewAlbum} />}

      {modaleAddNewAlbum && (
        <Modale
          submitNewAlbum={submitNewAlbum}
          album={album}
          changeDataAlbum={changeDataAlbum}
          setAlbum={setAlbum}
          allMetadata={allMetadata}
          setModaleAddNewAlbum={setModaleAddNewAlbum}
          addAlbumToCollection={addAlbumToCollection}
          setAddAlbumToCollection={setAddAlbumToCollection}
        />
      )}
    </div>
  );
};

export default Catalog;
