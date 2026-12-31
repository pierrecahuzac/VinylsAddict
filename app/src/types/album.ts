export interface AlbumFormState {
  title: string;
  artist: string;
  coverUrl: string;
  year: string | number;
  /** Mois (1-12) et jour (1-31) de sortie, optionnels — précision de l'année. */
  releaseMonth?: string | number;
  releaseDay?: string | number;
  price: string | number;
  gifted?: boolean;
  formatId: string;
  conditionId: string;
  variantId: string;
  color: string;
  genreId: string;
  styleId: string;
  /** Plusieurs styles (ex. Discogs) : prioritaire sur styleId à l'envoi. */
  styleIds?: string[];
  /** Noms de styles bruts Discogs : le serveur crée ceux absents de la taxonomie. */
  discogsStyleNames?: string[];
  trackCount?: string | number;
  diskCount?: string | number;
  editionSize?: string | number | null;
  copyNumber?: string;
  boughtAt?: string;
  notes?: string;
  barCode?: string | bigint;
  /** Id de la release Discogs sélectionnée (auto-remplissage) */
  discogsId?: number | string | null;
}

export interface AlbumProps {
  title: string;
  artist: string;
  cover?: string;
  id: string;
  year: string;
  color?: string;
  /** Présentation : vignette grille (défaut) ou ligne façon Bubble (pochette à gauche, titre + artiste à côté). */
  variant?: "grid" | "row";
  /** Tirage de l'édition (« 500 exemplaires »), quand il est connu. */
  editionSize?: number | null;
  /** Variante de format (ex. « LP », « Boxset »), quand elle est connue. */
  variantLabel?: string;
  /** Lien de la fiche : rend la carte ouvrable en nouvel onglet (clic molette, Ctrl+clic). */
  href?: string;
  onClick?: () => void;
  className?: string;
  isWishlisted?: boolean;
  onToggleWishlist?: (albumId: string) => void;
  isOwned?: boolean;
  /**
   * Rôle `listitem` posé automatiquement (carte enfant directe d'un `role="list"`).
   * À désactiver si la carte est enveloppée dans un autre `listitem`.
   */
  isListItem?: boolean;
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

// Alias : le formulaire d'ajout utilise le même état que la modale.
export type AlbumState = AlbumFormState;

export interface AlbumData {
  id: string;
  title: string;
  /** Chaîne joinée des artistes (", ") — compat affichage. */
  artist: string;
  /** Noms des artistes de l'album (relation Album↔Artist côté API). */
  artists?: string[];
  coverUrl?: string;
  releaseDate?: string | number;
  /** Mois (1-12) et jour (1-31) de sortie, quand ils sont connus. */
  releaseMonth?: number | null;
  releaseDay?: number | null;
  color?: string;
  trackCount?: number;
  diskNumber?: number;
  editionSize?: number | null;
  barCode?: string;
  discogsId?: number | null;
  /** Le visiteur est créateur ou admin : droits d'édition/suppression. */
  isOwner?: boolean;
  format?: {
    id: string;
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
