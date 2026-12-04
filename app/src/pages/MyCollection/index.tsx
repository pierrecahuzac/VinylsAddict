import {
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type SyntheticEvent,
} from "react";
import { useNavigate } from "react-router";
import axios from "axios";

import { useCollection } from "../../hooks/useCollection.ts";
import type { UserAlbumData } from "../../types/album.ts";

import Modale from "../../components/Modale/index.tsx";
import AddAlbumFab from "../../components/AddAlbumFab/index.tsx";
import Album from "../../components/Album/index.tsx";
import { ALBUM_GRID_CLASS } from "../../lib/layout.ts";
import { groupAlbumsByInitial } from "../../lib/alphabet.ts";
import AlphabetIndex from "../../components/AlphabetIndex/index.tsx";

interface AlbumState {
  artist: string;
  title: string;
  year: string;
  genreId: string;
  conditionId: string;
  variantId: string;
  formatId: string;
  price: string;
  editionSize?: string;
  copyNumber?: string;
  boughtAt?: string;
  notes?: string;
  gifted: boolean;
  coverUrl: string;
  color: string;
  styleId: string;
  trackCount: string;
  diskCount: string;
}

const initialAlbumState: AlbumState = {
  artist: "",
  title: "",
  year: "",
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
};

const MyCollection = () => {
  const { albums, getAllUserAlbums, isLoading, getAllMetadata, allMetadata } =
    useCollection<UserAlbumData>("userAlbums");
  const navigate = useNavigate();
  const [modaleAddNewAlbum, setModaleAddNewAlbum] = useState(false);
  const [album, setAlbum] = useState<AlbumState>(initialAlbumState);
  const [addAlbumToCollection, setAddAlbumToCollection] = useState(true);
  const [filters, setFilters] = useState({
    title: "",
    artist: "",
    year: "",
    styleId: "",
  });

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
    getAllMetadata();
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
      year: album.year ? parseInt(album.year) : null,
      price: album.price !== "" ? parseFloat(album.price) : null,
      trackCount: album.trackCount ? parseInt(album.trackCount) : null,
      diskCount: album.diskCount ? parseInt(album.diskCount) : null,
      editionSize: album.editionSize ? parseInt(album.editionSize) : null,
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

  const openAlbumDetails = (albumId: string) => {
    navigate(`/collection/album/${albumId}`);
  };

  const artists = useMemo(
    () =>
      Array.from(
        new Set(
          albums
            .map((item) => item.album?.artist)
            .filter((artist): artist is string => Boolean(artist)),
        ),
      ).sort((a, b) => a.localeCompare(b)),
    [albums],
  );
  const years = useMemo(
    () =>
      Array.from(
        new Set(
          albums
            .map((item) =>
              item.album?.releaseDate != null
                ? String(item.album.releaseDate)
                : "",
            )
            .filter(Boolean),
        ),
      ).sort((a, b) => Number(b) - Number(a)),
    [albums],
  );

  const filteredAlbums = useMemo(() => {
    const title = filters.title.trim().toLowerCase();
    return albums.filter((item) => {
      if (title && !(item.album?.title || "").toLowerCase().includes(title)) return false;
      if (filters.artist && item.album?.artist !== filters.artist) return false;
      if (filters.year && String(item.album?.releaseDate) !== filters.year) return false;
      if (filters.styleId && !(item.album?.styles ?? []).some((s) => s.id === filters.styleId)) {
        return false;
      }
      return true;
    });
  }, [albums, filters]);

  const hasFilters = Object.values(filters).some((value) => value !== "");
  const resetFilters = () =>
    setFilters({ title: "", artist: "", year: "", styleId: "" });
  const handleFilterChange = (
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const groups = groupAlbumsByInitial(filteredAlbums, (item) => item.album?.title || "");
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
            {hasFilters ? (
              <>
                <span className="text-[#8b5cf6] font-bold">{filteredAlbums.length}</span> album{filteredAlbums.length > 1 ? "s" : ""} correspondent à ta recherche.
              </>
            ) : (
              <>
                Tu possèdes <span className="text-[#8b5cf6] font-bold">{albums.length}</span> album{albums.length > 1 ? "s" : ""} au total.
              </>
            )}
          </div>
        )}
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
        {isLoading && (
          <div className="flex justify-center py-10">
            <p className="text-[#8b5cf6] animate-pulse">Ouverture des bacs...</p>
          </div>
        )}

        {!isLoading && filteredAlbums.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-gray-500 space-y-4">
            <p className="italic text-center">
              {hasFilters
                ? "Aucun album ne correspond à ces filtres."
                : "Ta collection est vide. Il est temps de chiner !"}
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
                onClick={openModaleAddNewAlbum}
                className="text-[#8b5cf6] hover:underline font-medium"
              >
                Ajouter mon premier disque →
              </button>
            )}
          </div>
        )}

        {filteredAlbums.length > 0 && (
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
                    {group.items.map((item: UserAlbumData) => (
                      <Album
                        id={item.id}
                        key={item.id}
                        title={item?.album?.title}
                        artist={item?.album?.artist}
                        cover={item?.album?.coverUrl}
                        year={String(item?.album?.releaseDate)}
                        onClick={() => openAlbumDetails(item.id)}
                        className="w-full"
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
            <AlphabetIndex groups={groups} onSelect={scrollToLetter} />
          </div>
        )}
      </main>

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
