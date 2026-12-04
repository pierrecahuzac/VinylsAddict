import { useState } from "react";
import api from "../lib/axios";
import type { AllMetadata, AlbumData, UserAlbumData } from "../types/album";

type CollectionScope = "albums" | "userAlbums";

let albumsCache: AlbumData[] | null = null;
let userAlbumsCache: UserAlbumData[] | null = null;
let metadataCache: AllMetadata | null = null;
let genresCache: unknown[] | null = null;

export const clearCollectionCache = () => {
  albumsCache = null;
  userAlbumsCache = null;
  metadataCache = null;
  genresCache = null;
};

export const useCollection = <T = AlbumData>(scope?: CollectionScope) => {
  const initialAlbums = (
    scope === "albums"
      ? albumsCache
      : scope === "userAlbums"
        ? userAlbumsCache
        : null
  ) as T[] | null;

  const [genres, setGenres] = useState<unknown[]>(genresCache ?? []);
  const [albums, setAlbums] = useState<T[]>(initialAlbums ?? []);
  const [albumsTotal, setAlbumsTotal] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(
    Boolean(scope) && initialAlbums === null,
  );
  const [isMetadataLoading, setIsMetadataLoading] = useState(false);
  const [allMetadata, setAllMetadata] = useState<AllMetadata | null>(
    metadataCache,
  );

  const getAllMetadata = async () => {
    if (!metadataCache) setIsMetadataLoading(true);
    try {
      const result = await api.get("/metadatas");

      metadataCache = result.data;
      setAllMetadata(result.data);
    } catch (error) {
      console.error("Erreur Métadonnées:", error);
    } finally {
      setIsMetadataLoading(false);
    }
  };

  const getAllGenres = async () => {
    if (!genresCache) setIsLoading(true);
    try {
      const result = await api.get("/genres");
      const data = Array.isArray(result.data) ? result.data : [];

      genresCache = data;
      setGenres(data);
    } catch (error) {
      console.error("Erreur Genres:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const getAllAlbums = async (params?: {
    take?: number;
    skip?: number;
    sort?: string;
    order?: string;
  }) => {
    setIsLoading(true);
    try {
      const result = await api.get("/albums", { params });
      const data = Array.isArray(result.data) ? result.data : [];
      const total = Number(result.headers?.["x-total-count"]);

      albumsCache = data;
      setAlbums(data);
      setAlbumsTotal(Number.isFinite(total) ? total : data.length);
    } catch (error) {
      console.error("Erreur Albums:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const getAllUserAlbums = async () => {
    if (!userAlbumsCache) setIsLoading(true);
    try {
      const result = await api.get("/users/albums");
      const data = Array.isArray(result.data?.allUserAlbums)
        ? result.data.allUserAlbums
        : [];

      userAlbumsCache = data;
      setAlbums(data);
    } catch (error) {
      console.error("Erreur Collection:", error);
    } finally {
      setIsLoading(false);
    }
  };

  return {
    genres,
    albums,
    albumsTotal,
    getAllGenres,
    getAllAlbums,
    getAllUserAlbums,
    isLoading,
    isMetadataLoading,
    getAllMetadata,
    allMetadata,
  };
};
