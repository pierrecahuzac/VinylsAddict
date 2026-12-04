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
import { useUser } from "../../contexts/userContext.tsx";

import Album from "../../components/Album/index.tsx";
import Modale from "../../components/Modale/index.tsx";
import { IoAddOutline } from "react-icons/io5";
import AddAlbumFab from "../../components/AddAlbumFab/index.tsx";
import { ALBUM_GRID_CLASS } from "../../lib/layout.ts";
import { groupAlbumsByInitial } from "../../lib/alphabet.ts";
import AlphabetIndex from "../../components/AlphabetIndex/index.tsx";

import type { AlbumState, AlbumData } from "../../types/album.ts";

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

const Catalog = () => {
  const { albums, isLoading, getAllAlbums, getAllMetadata, allMetadata } =
    useCollection<AlbumData>("albums");
  const { userIsLogged } = useUser();

  const navigate = useNavigate();
  const [modaleAddNewAlbum, setModaleAddNewAlbum] = useState(false);

  const [album, setAlbum] = useState<AlbumState>(initialAlbumState);
  const [addAlbumToCollection, setAddAlbumToCollection] = useState(false);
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
    getAllAlbums();
    getAllMetadata();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submitNewAlbum = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();

    const payload = {
      ...album,
      year: album.year ? Number(album.year) : null,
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
      getAllAlbums();
    } catch (error) {
      console.error("Erreur création album:", error);
    }
  };

  const openAlbumDetails = (albumId: string) => {
    navigate(`/album/${albumId}`);
  };

  const openModaleAddNewAlbum = () => {
    getAllMetadata();
    setModaleAddNewAlbum(true);
  };

  const artists = useMemo(
    () =>
      Array.from(
        new Set(
          albums
            .map((item) => item.artist)
            .filter((artist): artist is string => Boolean(artist)),
        ),
      ).sort(
        (a, b) => a.localeCompare(b),
      ),
    [albums],
  );
  const years = useMemo(
    () =>
      Array.from(
        new Set(
          albums
            .map((item) => (item.releaseDate != null ? String(item.releaseDate) : ""))
            .filter(Boolean),
        ),
      ).sort((a, b) => Number(b) - Number(a)),
    [albums],
  );

  const filteredAlbums = useMemo(() => {
    const title = filters.title.trim().toLowerCase();
    return albums.filter((item) => {
      if (title && !item.title.toLowerCase().includes(title)) return false;
      if (filters.artist && item.artist !== filters.artist) return false;
      if (filters.year && String(item.releaseDate) !== filters.year) return false;
      if (filters.styleId && !(item.styles ?? []).some((s) => s.id === filters.styleId)) {
        return false;
      }
      return true;
    });
  }, [albums, filters]);

  const hasFilters = Object.values(filters).some((value) => value !== "");
  const groups = groupAlbumsByInitial(filteredAlbums, (item) => item.title);
  const resetFilters = () =>
    setFilters({ title: "", artist: "", year: "", styleId: "" });
  const handleFilterChange = (
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };
  const scrollToLetter = (letter: string) => {
    document
      .getElementById(`letter-${letter}`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="p-4 flex flex-col gap-6 max-w-6xl mx-auto w-full">
      <header className="text-center space-y-2">
        <h1 className="text-3xl font-bold text-white tracking-tight">
          Catalogue
        </h1>
        <div className="text-gray-400 text-sm font-medium">
          {hasFilters ? (
            <>
              <span className="text-[#8b5cf6] font-bold">{filteredAlbums.length}</span>{" "}
              album{filteredAlbums.length > 1 ? "s" : ""} correspondent à ta recherche.
            </>
          ) : (
            <>
              Il y a{" "}
              <span className="text-[#8b5cf6] font-bold">{albums.length}</span>{" "}
              album{albums.length > 1 ? "s" : ""} dans les derniers ajouts.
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
              <option key={artist} value={artist}>
                {artist}
              </option>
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
              <option key={year} value={year}>
                {year}
              </option>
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
            <p className="text-[#8b5cf6] animate-pulse font-medium">
              Ouverture des bacs...
            </p>
          </div>
        )}
        {!isLoading && filteredAlbums.length === 0 && (
          <div className="text-center text-gray-500 py-10 italic space-y-3">
            <p>
              {hasFilters
                ? "Aucun album ne correspond à ces filtres."
                : "Aucun album dans les derniers ajouts."}
            </p>
            {hasFilters ? (
              <button
                onClick={resetFilters}
                className="text-sm font-semibold text-[#8b5cf6] not-italic hover:underline"
              >
                Réinitialiser les filtres
              </button>
            ) : (
              userIsLogged && (
                <button
                  onClick={openModaleAddNewAlbum}
                  className="mx-auto flex items-center gap-2 rounded-full border border-[#8b5cf6]/40 px-4 py-2 text-sm font-semibold text-[#8b5cf6] not-italic transition-colors hover:bg-[#8b5cf6]/10"
                >
                  <IoAddOutline size={18} />
                  Ajouter un vinyle
                </button>
              )
            )}
          </div>
        )}
        {!isLoading && albums.length > 0 && !hasFilters && (
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-white tracking-tight">Récemment ajoutés</h2>
            <div className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory scrollbar-hide">
              {albums.slice(0, 10).map((item: AlbumData) => (
                <button
                  key={`carousel-${item.id}`}
                  onClick={() => openAlbumDetails(item.id)}
                  className="snap-start shrink-0 w-36 group"
                >
                  <div className="aspect-square w-full overflow-hidden rounded-2xl bg-white/5 shadow-lg ring-1 ring-white/5 transition-transform group-hover:scale-[1.02]">
                    <img
                      src={item.coverUrl || "/placeholder.jpg"}
                      alt={item.title}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      loading="lazy"
                    />
                  </div>
                  <p className="mt-2 text-xs font-semibold text-white line-clamp-1 group-hover:text-[#8b5cf6]">
                    {item.title}
                  </p>
                  <p className="text-[10px] text-gray-400 truncate">{item.artist}</p>
                </button>
              ))}
            </div>
          </section>
        )}

        <h2 className="text-lg font-bold text-white tracking-tight">Tous les albums</h2>
        {filteredAlbums.length > 0 && (
          <div className="flex flex-col-reverse gap-4 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1 space-y-8">
              {groups.map((group) => (
                <section
                  key={group.letter}
                  id={`letter-${group.letter}`}
                  className="scroll-mt-20"
                >
                  <h3 className="mb-3 border-b border-white/10 pb-1 text-lg font-black text-[#8b5cf6]">
                    {group.letter}
                  </h3>
                  <div className={ALBUM_GRID_CLASS}>
                    {group.items.map((item: AlbumData) => (
                      <Album
                        id={item.id}
                        key={item.id}
                        title={item.title}
                        artist={item.artist}
                        cover={item.coverUrl}
                        year={String(item.releaseDate)}
                        color={item.color}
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
