export interface AlbumFormState {
  title: string;
  artist: string;
  coverUrl: string;
  year: string | number;
  price: string | number;
  gifted?: boolean;
  formatId: string;
  conditionId: string;
  variantId: string;
  color: string;
  genreId: string;
  styleId: string;
  trackCount?: string | number;
  diskCount?: string | number;
  editionSize?: string | number | null;
  copyNumber?: string;
  boughtAt?: string;
  notes?: string;
  barCode?: string | bigint;
}

export interface AlbumProps {
  title: string;
  artist: string;
  cover?: string;
  id: string;
  year: string;
  color?: string;
  onClick: () => void;
  className?: string;
  isWishlisted?: boolean;
  onToggleWishlist?: (albumId: string) => void;
  isOwned?: boolean;
}

export interface MetadataItem {
  id: string;
  name?: string;
  nameEN?: string;
  nameFR?: string;
  genreId?: string;
  styles?: MetadataItem[];
}

export interface AllMetadata {
  formats?: MetadataItem[] | [] | null;
  conditions?: MetadataItem[] | [] | null;
  variants?: MetadataItem[] | [] | null;
  genres?: MetadataItem[] | [] | null;
  styles?: MetadataItem[] | [] | null;
}

export interface AlbumState {
  artist: string;
  title: string;
  year: string;
  genreId: string;
  conditionId: string;
  variantId: string;
  formatId: string;
  price: string;
  gifted?: boolean;
  coverUrl: string;
  color: string;
  styleId: string;
  trackCount?: string;
  diskCount?: string;
  editionSize?: string;
  copyNumber?: string;
  boughtAt?: string;
  notes?: string;
}

export interface AlbumData {
  id: string;
  title: string;
  artist: string;
  coverUrl?: string;
  releaseDate?: string | number;
  color?: string;
  trackCount?: number;
  diskNumber?: number;
  editionSize?: number | null;
  barCode?: string;
  format?: {
    speed?: string;
    name: string;
  };
  genres?: MetadataItem[];
  styles?: MetadataItem[];
  vinylVariants?: MetadataItem[];
  vinylVariant?: MetadataItem;
}

export interface CollectionImageData {
  id: string;
  url: string;
  description?: string;
}

export interface UserAlbumData {
  id: string;
  price?: number;
  copyNumber?: string | null;
  boughtAt?: string | null;
  notes?: string | null;
  editionSize?: number | null;
  signed?: boolean;
  gifted?: boolean;
  condition?: MetadataItem;
  album: AlbumData;
  userId?: string;
  images?: CollectionImageData[];
}

export interface FullAlbumState {
  album: AlbumData;
  userAlbum?: UserAlbumData;
}
