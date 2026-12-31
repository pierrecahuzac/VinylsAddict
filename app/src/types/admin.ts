export interface AdminStatsData {
  users: { total: number; admins: number; blocked: number; recent: number };
  albums: { total: number };
  collection: { items: number; value: number; photos: number };
  wishlist: { items: number };
  topGenres: { id: string; name: string; count: number }[];
  mostOwnedAlbums: {
    id: string;
    title: string;
    artist: string;
    artists?: string[];
    coverUrl?: string | null;
    owners: number;
  }[];
  latestUsers: {
    id: string;
    username: string | null;
    email: string;
    role: string;
    createdAt: string;
  }[];
}

export interface AdminUser {
  id: string;
  username: string | null;
  email: string;
  role: string;
  canConnect: boolean;
}

export interface MetadataEntry {
  id: string;
  name?: string;
  nameEN?: string;
  nameFR?: string;
  genreId?: string;
  genre?: { id: string; name: string };
  speed?: string | null;
  description?: string | null;
  styles?: MetadataEntry[];
}

export interface MetadataBuckets {
  genres: MetadataEntry[];
  styles: MetadataEntry[];
  conditions: MetadataEntry[];
  formats: MetadataEntry[];
  variants: MetadataEntry[];
}
