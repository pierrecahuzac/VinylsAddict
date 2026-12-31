import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useCollection } from "../../hooks/useCollection.ts";
import type { UserAlbumData } from "../../types/album.ts";
import {
  IoAlbumsOutline,
  IoCalendarOutline,
  IoDiscOutline,
  IoHeartOutline,
  IoImagesOutline,
  IoLibraryOutline,
  IoMedalOutline,
  IoMusicalNotesOutline,
  IoPricetagOutline,
  IoStatsChartOutline,
  IoStarOutline,
  IoTrendingDownOutline,
  IoTrendingUpOutline,
} from "react-icons/io5";

const countBy = <T,>(items: T[], keyFn: (item: T) => string | undefined) => {
  const map = new Map<string, number>();
  for (const item of items) {
    const key = keyFn(item)?.trim();
    if (!key) continue;
    map.set(key, (map.get(key) || 0) + 1);
  }
  return [...map.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
};

const decadeOf = (releaseDate?: string | number) => {
  if (releaseDate === undefined || releaseDate === null || releaseDate === "") return undefined;
  const year = Number(String(releaseDate).slice(0, 4));
  if (!Number.isFinite(year) || year <= 0) return undefined;
  return `${Math.floor(year / 10) * 10}s`;
};

const StatCard = ({
  label,
  value,
  suffix,
  icon,
  tone,
  sub,
}: {
  label: string;
  value: string;
  suffix?: string;
  icon: React.ReactNode;
  tone: string;
  sub?: string;
}) => (
  <div className="flex items-center gap-4 rounded-3xl border border-white/10 bg-white/5 p-5 shadow-lg">
    <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${tone}`}>
      {icon}
    </div>
    <div className="min-w-0">
      <p className="text-[10px] font-black uppercase tracking-widest text-gray-500">{label}</p>
      <p className="truncate text-2xl font-bold text-white">
        {value}
        {suffix && <span className="ml-1 text-sm font-normal text-gray-400">{suffix}</span>}
      </p>
      {sub && <p className="truncate text-[11px] text-gray-500">{sub}</p>}
    </div>
  </div>
);

const BarList = ({
  title,
  icon,
  entries,
  unit,
  emptyLabel,
}: {
  title: string;
  icon: React.ReactNode;
  entries: { name: string; count: number }[];
  unit: string;
  emptyLabel: string;
}) => {
  const max = Math.max(1, ...entries.map((entry) => entry.count));
  return (
    <section className="space-y-4 rounded-2xl border border-white/10 bg-[#0a0a0a] p-5">
      <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-widest text-gray-400">
        <span className="text-[#10b981]">{icon}</span> {title}
      </h2>
      {entries.length === 0 ? (
        <p className="text-sm italic text-gray-500">{emptyLabel}</p>
      ) : (
        <ul className="space-y-3">
          {entries.map((entry) => (
            <li key={entry.name} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="truncate font-semibold text-gray-200">{entry.name}</span>
                <span className="shrink-0 text-gray-500">
                  {entry.count} {unit}
                  {entry.count > 1 ? "s" : ""}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/5">
                <div
                  className="h-full rounded-full bg-[#10b981]"
                  style={{ width: `${Math.round((entry.count / max) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

const MyStats = () => {
  const { albums, getAllUserAlbums, isLoading } =
    useCollection<UserAlbumData>("userAlbums");
  const [wishlistCount, setWishlistCount] = useState<number | null>(null);
  // Valeur de marché estimée (suggestions Discogs par exemplaire).
  const [marketValue, setMarketValue] = useState<{
    count: number;
    priced: number;
    total: number;
    average: number;
    min: { value: number; title: string; artist: string } | null;
    max: { value: number; title: string; artist: string } | null;
    // Nombre d'exemplaires dont le prix n'est pas encore mémorisé.
    unknown?: number;
  } | null>(null);
  const [isValuating, setIsValuating] = useState(false);

  const fetchWishlistCount = async () => {
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_BACKEND_URL_DEV}/wishlists`,
        { withCredentials: true },
      );
      setWishlistCount(response.data.length);
    } catch (error) {
      console.error("Error fetching wishlist count:", error);
      setWishlistCount(0);
    }
  };

  // Valeur de marché : calcul 100 % LOCAL côté API (somme des prix déjà
  // mémorisés en base) — cet appel ne touche jamais à Discogs, il est donc
  // lancé automatiquement à l'ouverture de la page, sans risque de quota.
  const fetchMarketValue = async () => {
    if (isValuating) return;
    setIsValuating(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_BACKEND_URL_DEV}/discogs/collection-value`,
        { withCredentials: true },
      );
      setMarketValue(response.data);
    } catch (error) {
      console.error("Error fetching market value:", error);
    } finally {
      setIsValuating(false);
    }
  };

  useEffect(() => {
    getAllUserAlbums();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchWishlistCount();
    void fetchMarketValue();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stats = useMemo(() => {
    const prices = albums
      .map((item) => Number(item.price))
      .filter((price) => Number.isFinite(price) && price > 0);
    const totalValue = prices.reduce((acc, price) => acc + price, 0);
    const averagePrice = prices.length ? totalValue / prices.length : 0;

    const expanded = albums.flatMap((item) =>
      (item.album?.artists?.length ? item.album.artists : [item.album?.artist]).filter(Boolean).map((name) => ({ ...item, album: { ...item.album!, artist: name as string } })),
    );
    const topArtists = countBy(expanded, (item) => item.album?.artist).slice(0, 5);
    const topGenres = countBy(
      albums.flatMap((item) => item.album?.genres ?? []),
      (genre) => genre.nameFR || genre.name,
    ).slice(0, 6);
    const decades = countBy(albums, (item) => decadeOf(item.album?.releaseDate)).sort(
      (a, b) => b.name.localeCompare(a.name),
    );
    const formats = countBy(albums, (item) => item.album?.format?.name).slice(0, 5);

    return {
      total: albums.length,
      totalValue,
      averagePrice,
      pricedCount: prices.length,
      topArtists,
      topGenres,
      decades,
      formats,
      gifted: albums.filter((item) => item.gifted).length,
      signed: albums.filter((item) => item.signed).length,
      withPhotos: albums.filter((item) => (item.images?.length || 0) > 0).length,
    };
  }, [albums]);

  const artistCovers = useMemo(() => {
    const map = new Map<string, string | undefined>();
    for (const item of albums) {
      const names = item.album?.artists?.length ? item.album.artists : [item.album?.artist];
      for (const artist of names) {
        if (!artist || map.has(artist)) continue;
        map.set(artist, item.album?.coverUrl);
      }
    }
    return map;
  }, [albums]);

  return (
    <div className="mx-auto flex min-h-full w-full max-w-6xl flex-col gap-8 bg-[#0a0a0a] p-6">
      <header className="space-y-1">
        <h1 className="text-3xl font-bold uppercase tracking-tight text-white">Mes statistiques</h1>
        <p className="text-sm font-medium text-gray-500">Ta collection en chiffres.</p>
      </header>

      <section className="space-y-8">
        <div className="space-y-2">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Ma collection"
              value={isLoading ? "…" : String(stats.total)}
              suffix="album(s)"
              icon={<IoLibraryOutline size={28} aria-hidden />}
              tone="bg-blue-500/20 text-blue-400"
            />
            <StatCard
              label="Ma wishlist"
              value={wishlistCount === null ? "…" : String(wishlistCount)}
              suffix="souhait(s)"
              icon={<IoHeartOutline size={28} aria-hidden />}
              tone="bg-red-500/20 text-red-400"
            />
            <StatCard
              label="Valeur totale"
              value={isLoading ? "…" : stats.totalValue.toFixed(2)}
              suffix="€"
              icon={<IoStatsChartOutline size={28} aria-hidden />}
              tone="bg-green-500/20 text-green-400"
            />
            <StatCard
              label="Prix moyen"
              value={isLoading ? "…" : stats.averagePrice.toFixed(2)}
              suffix="€"
              icon={<IoPricetagOutline size={28} aria-hidden />}
              tone="bg-amber-500/20 text-amber-400"
            />
          </div>
          {marketValue && marketValue.priced > 0 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Valeur de marché"
                value={marketValue.total.toFixed(2)}
                suffix="€"
                sub={`estimation sur ${marketValue.priced}/${marketValue.count} vinyle(s)`}
                icon={<IoTrendingUpOutline size={28} aria-hidden />}
                tone="bg-emerald-500/20 text-emerald-400"
              />
              <StatCard
                label="Prix moyen (marché)"
                value={marketValue.average.toFixed(2)}
                suffix="€"
                sub="par vinyle estimé"
                icon={<IoStatsChartOutline size={28} aria-hidden />}
                tone="bg-teal-500/20 text-teal-400"
              />
              <StatCard
                label="Moins cher"
                value={marketValue.min ? marketValue.min.value.toFixed(2) : "—"}
                suffix="€"
                sub={marketValue.min ? `${marketValue.min.title} — ${marketValue.min.artist}` : undefined}
                icon={<IoTrendingDownOutline size={28} aria-hidden />}
                tone="bg-sky-500/20 text-sky-400"
              />
              <StatCard
                label="Le plus cher"
                value={marketValue.max ? marketValue.max.value.toFixed(2) : "—"}
                suffix="€"
                sub={marketValue.max ? `${marketValue.max.title} — ${marketValue.max.artist}` : undefined}
                icon={<IoTrendingUpOutline size={28} aria-hidden />}
                tone="bg-fuchsia-500/20 text-fuchsia-400"
              />
            </div>
          )}
          {!marketValue && isValuating && (
            <p
              role="status"
              className="text-right text-[11px] text-gray-500 animate-pulse"
            >
              Calcul de la valeur de marché…
            </p>
          )}
          {marketValue && marketValue.priced === 0 && (
            <p role="status" className="text-right text-[11px] text-gray-500">
              Aucun prix mémorisé pour l'instant — ouvre les fiches de tes
              albums : le prix s'y récupère et reste enregistré en base.
            </p>
          )}
          <p className="text-right text-[11px] text-gray-500">
            Valeurs calculées à partir du prix des vinyles, hors frais de port.
            {marketValue && marketValue.priced > 0 && (
              <>
                {" "}
                Prix mémorisé en base : calculé localement à partir des fiches
                ouvertes, sans requête Discogs. Estimation sur{" "}
                {marketValue.priced}/{marketValue.count} vinyle(s).
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <span className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-bold text-gray-300">
            <IoStarOutline className="text-amber-400" aria-hidden /> {stats.signed} dédicacé(s)
          </span>
          <span className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-bold text-gray-300">
            <IoHeartOutline className="text-pink-400" aria-hidden /> {stats.gifted} offert(s)
          </span>
          <span className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-bold text-gray-300">
            <IoImagesOutline className="text-sky-400" aria-hidden /> {stats.withPhotos} avec photo(s)
          </span>
        </div>

        {!isLoading && stats.total === 0 ? (
          <p className="rounded-2xl border border-dashed border-white/10 py-16 text-center italic text-gray-500">
            Ta collection est vide pour le moment. Ajoute un vinyle pour voir tes stats arriver !
          </p>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <BarList
                title="Top genres"
                icon={<IoMusicalNotesOutline size={16} aria-hidden />}
                entries={stats.topGenres}
                unit="album"
                emptyLabel="Aucun genre renseigné."
              />
              <BarList
                title="Par décennie"
                icon={<IoCalendarOutline size={16} aria-hidden />}
                entries={stats.decades}
                unit="album"
                emptyLabel="Aucune année renseignée."
              />
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="space-y-4 rounded-2xl border border-white/10 bg-[#0a0a0a] p-5">
                <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-widest text-gray-400">
                  <IoMedalOutline className="text-[#10b981]" size={16} aria-hidden /> Top artistes
                </h2>
                {stats.topArtists.length === 0 ? (
                  <p className="text-sm italic text-gray-500">Aucun artiste pour le moment.</p>
                ) : (
                  <ul className="space-y-2">
                    {stats.topArtists.map((artist, index) => (
                      <li
                        key={artist.name}
                        className="flex items-center gap-3 rounded-xl bg-white/5 p-2"
                      >
                        <span className="w-5 shrink-0 text-center text-xs font-black text-gray-500">
                          {index + 1}
                        </span>
                        <img
                          src={artistCovers.get(artist.name) || "/placeholder.jpg"}
                          alt={`Artiste ${artist.name}`}
                          className="h-10 w-10 shrink-0 rounded-lg object-cover"
                          loading="lazy"
                        />
                        <p className="min-w-0 flex-1 truncate text-sm font-semibold text-white">
                          {artist.name}
                        </p>
                        <span className="shrink-0 rounded-full bg-[#10b981]/15 px-2 py-1 text-[10px] font-bold text-[#10b981]">
                          {artist.count} album{artist.count > 1 ? "s" : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="space-y-4 rounded-2xl border border-white/10 bg-[#0a0a0a] p-5">
                <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-widest text-gray-400">
                  <IoDiscOutline className="text-[#10b981]" size={16} aria-hidden /> Formats
                </h2>
                {stats.formats.length === 0 ? (
                  <p className="text-sm italic text-gray-500">Aucun format renseigné.</p>
                ) : (
                  <ul className="space-y-2">
                    {stats.formats.map((format) => (
                      <li
                        key={format.name}
                        className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2"
                      >
                        <span className="flex items-center gap-2 text-sm font-semibold text-gray-200">
                          <IoAlbumsOutline className="text-gray-500" size={14} aria-hidden />
                          {format.name}
                        </span>
                        <span className="text-xs text-gray-500">{format.count}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </>
        )}
      </section>
    </div>
  );
};

export default MyStats;
