export interface DiscogsFormat {
  name?: string;
  text?: string;
  descriptions?: string[];
  qty?: string | number;
}

export interface DiscogsArtist {
  name: string;
}

export interface DiscogsTrack {
  type_?: string;
}

export interface DiscogsIdentifier {
  type?: string;
  value?: string;
}

export interface DiscogsImage {
  uri?: string;
}

export interface DiscogsRelease {
  id?: number;
  title?: string;
  year?: number | string;
  notes?: string;
  genres?: string[];
  styles?: string[];
  formats?: DiscogsFormat[];
  artists?: DiscogsArtist[];
  images?: DiscogsImage[];
  thumb?: string;
  tracklist?: DiscogsTrack[];
  identifiers?: DiscogsIdentifier[];
}

export interface DiscogsEditionInfo {
  id?: number | string;
  edition?: string;
  color?: string;
  label?: string;
  catno?: string;
}

export interface DiscogsSearchResult {
  id: number;
  title?: string;
  year?: number | string;
  country?: string;
  cover_image?: string;
  thumb?: string;
  format?: string[];
  catno?: string;
  /** Tableau des labels renvoyé par la recherche Discogs (1ère entrée = label principal) */
  label?: string[];
  editionInfo?: DiscogsEditionInfo;
}
