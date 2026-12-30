import {
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type SyntheticEvent,
} from "react";
import axios from "axios";

import { useListUrlState } from "../../hooks/useListUrlState.ts";
import { useCollection } from "../../hooks/useCollection.ts";
import type { AlbumState, UserAlbumData } from "../../types/album.ts";

import Modale from "../../components/Modale/index.tsx";
import AddAlbumFab from "../../components/AddAlbumFab/index.tsx";
import Album from "../../components/Album/index.tsx";
import { ALBUM_GRID_CLASS } from "../../lib/layout.ts";
import AlphabetIndex from "../../components/AlphabetIndex/index.tsx";
import SearchFilter from "../../components/SearchFilter/index.tsx";
import SortBar from "../../components/SortBar/index.tsx";
import { matchesSearch } from "../../lib/search.ts";
import {
  nextSort,
  sortAlbumsBy,
  groupAlbumsForSort,
  type SortKey,
} from "../../lib/sort.ts";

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

const MyCollection = () => {
  const { albums, getAllUserAlbums, isLoading, getAllMetadata, allMetadata } =
    useCollection<UserAlbumData>("userAlbums");
  const [modaleAddNewAlbum, setModaleAddNewAlbum] = useState(false);
  const [album, setAlbum] = useState<AlbumState>(initialAlbumState);
  const [addAlbumToCollection, setAddAlbumToCollection] = useState(true);
  const { sort, setSort, query, setQuery } = useListUrlState();

  // Filtre de recherche : local, instantané, sur le titre et l'artiste.
  const filteredAlbums = useMemo(
    () =>
      albums.filter((item) =>
        matchesSearch(query, item.album?.title, item.album?.artist),
      ),
    [albums, query],
  );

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

  useEffect(() => {
    getAllUserAlbums();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openModaleAddNewAlbum = () => {
    getAllMetadata();
    setModaleAddNewAlbum(true);
  };

  const submitNewAlbum = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();

    const payload = {
      ...album,
      year: album.year ? Number(album.year) : null,
      releaseMonth: album.releaseMonth ? Number(album.releaseMonth) : null,
      releaseDay: album.releaseDay ? Number(album.releaseDay) : null,
      price: album.price !== "" ? Number(album.price) : null,
      trackCount: album.trackCount ? Number(album.trackCount) : null,
      diskCount: album.diskCount ? Number(album.diskCount) : null,
      editionSize: album.editionSize ? Number(album.editionSize) : null,
      copyNumber: album.copyNumber ? album.copyNumber.trim() : null,
      boughtAt: album.boughtAt || null,
      notes: album.notes?.trim() || null,
      addAlbumToCollection: true,
      gifted: album.gifted,
    };

    try {
      await axios.post(
        `${import.meta.env.VITE_BACKEND_URL_DEV}/albums`,
        payload,
        { withCredentials: true },
      );

      setAlbum(initialAlbumState);
      setModaleAddNewAlbum(false);
      getAllUserAlbums();
    } catch (error) {
      console.error("Erreur création album:", error);
    }
  };


  const displayAlbums = useMemo(
    () =>
      sort
        ? sortAlbumsBy(filteredAlbums, sort, {
            title: (item) => item.album?.title || "",
            artist: (item) => item.album?.artist || "",
            year: (item) => item.album?.releaseDate,
          })
        : filteredAlbums,
    [filteredAlbums, sort],
  );
  const groups = useMemo(
    () =>
      groupAlbumsForSort(displayAlbums, sort, {
        title: (item) => item.album?.title || "",
        artist: (item) => item.album?.artist || "",
      }),
    [displayAlbums, sort],
  );
  // L'index par lettre ne s'affiche que s'il y a des groupes (pas sur « Année »)
  const showGroups = groups.length > 0;
  const handleSort = (key: SortKey) => setSort((current) => nextSort(current, key));
  const scrollToLetter = (letter: string) => {
    document
      .getElementById(`letter-${letter}`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="p-4 flex flex-col gap-6 bg-[#0a0a0a] min-h-full max-w-6xl mx-auto w-full">
      <header className="text-center space-y-2">
        <h1 className="text-3xl font-bold text-white">Ma Collection</h1>
        {!isLoading && (
          <div className="text-gray-400 text-sm">
            Tu possèdes <span className="text-[#10b981] font-bold">{albums.length}</span> album{albums.length > 1 ? "s" : ""} au total.
          </div>
        )}
      </header>

      {albums.length > 0 && (
        <SearchFilter
          value={query}
          onChange={setQuery}
          count={{ found: filteredAlbums.length, total: albums.length }}
        />
      )}

      <SortBar sort={sort} onSort={handleSort} onReset={() => setSort(null)} />

      <section className="w-full">
        {isLoading && (
          <div className="flex justify-center py-10">
            <p role="status" className="text-[#10b981] animate-pulse">Ouverture des bacs...</p>
          </div>
        )}

        {!isLoading && albums.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-gray-500 space-y-4">
            <p className="italic text-center">Ta collection est vide. Il est temps de chiner !</p>
            <button
              onClick={openModaleAddNewAlbum}
              className="text-[#10b981] hover:underline font-medium"
            >
              Ajouter mon premier disque →
            </button>
          </div>
        )}

        {!isLoading && albums.length > 0 && filteredAlbums.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-gray-500 space-y-4">
            <p className="italic text-center">
              Aucun résultat pour « <span className="text-white not-italic">{query}</span> ».
            </p>
            <button
              type="button"
              onClick={() => setQuery("")}
              className="text-[#10b981] hover:underline font-medium"
            >
              Effacer la recherche →
            </button>
          </div>
        )}

        {showGroups ? (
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
                    {group.items.map((item: UserAlbumData) => (
                      <Album
                        id={item.id}
                        key={item.id}
                        title={item?.album?.title}
                        artist={item?.album?.artist}
                        cover={item?.album?.coverUrl}
                        year={String(item?.album?.releaseDate)}
                        color={item?.album?.color}
                        editionSize={item?.album?.editionSize ?? item?.editionSize}
                        variantLabel={item?.album?.vinylVariant?.nameFR || item?.album?.vinylVariant?.nameEN}
                        href={`/collection/album/${item.id}`}
                        className="w-full"
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
            <AlphabetIndex groups={groups} onSelect={scrollToLetter} />
          </div>
        ) : (
          <div role="list" className={ALBUM_GRID_CLASS}>
            {displayAlbums.map((item: UserAlbumData) => (
              <Album
                id={item.id}
                key={item.id}
                title={item?.album?.title}
                artist={item?.album?.artist}
                cover={item?.album?.coverUrl}
                year={String(item?.album?.releaseDate)}
                        color={item?.album?.color}
                        editionSize={item?.album?.editionSize ?? item?.editionSize}
                        variantLabel={item?.album?.vinylVariant?.nameFR || item?.album?.vinylVariant?.nameEN}
                href={`/collection/album/${item.id}`}
                className="w-full"
              />
            ))}
          </div>
        )}
      </section>

      <AddAlbumFab onClick={openModaleAddNewAlbum} />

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
          isCollectionContext={true}
        />
      )}
    </div>
  );
};

export default MyCollection;
