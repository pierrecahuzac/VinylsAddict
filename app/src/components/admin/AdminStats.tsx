import { useEffect, useState } from "react";
import {
  IoAlbumsOutline,
  IoHeartOutline,
  IoImagesOutline,
  IoLibraryOutline,
  IoPeopleOutline,
  IoPersonAddOutline,
  IoStatsChartOutline,
} from "react-icons/io5";

import api from "../../lib/axios";
import useToast from "../../hooks/useToast";
import type { AdminStatsData } from "../../types/admin";

const StatCard = ({
  label,
  value,
  hint,
  icon,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: React.ReactNode;
  tone: string;
}) => (
  <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-[#0a0a0a] p-5 shadow-lg">
    <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${tone}`}>
      {icon}
    </div>
    <div className="min-w-0">
      <p className="text-[10px] font-black uppercase tracking-widest text-gray-500">{label}</p>
      <p className="truncate text-2xl font-bold text-white">{value}</p>
      {hint && <p className="truncate text-xs text-gray-500">{hint}</p>}
    </div>
  </div>
);

const AdminStats = () => {
  const [stats, setStats] = useState<AdminStatsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { onError } = useToast();

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await api.get<AdminStatsData>("/users/stats");
        setStats(response.data);
      } catch (error) {
        console.error(error);
        onError("Impossible de charger les statistiques");
      } finally {
        setIsLoading(false);
      }
    };
    fetchStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (isLoading) {
    return <p role="status" className="animate-pulse py-10 text-center text-[#10b981]">Calcul des statistiques...</p>;
  }
  if (!stats) {
    return <p className="py-10 text-center text-gray-500 italic">Aucune statistique disponible.</p>;
  }

  const maxGenre = Math.max(1, ...stats.topGenres.map((genre) => genre.count));
  const totalGenreAlbums = stats.topGenres.reduce((acc, genre) => acc + genre.count, 0);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Membres"
          value={String(stats.users.total)}
          hint={`${stats.users.admins} admin(s) · ${stats.users.blocked} bloqué(s) · +${stats.users.recent} ce mois`}
          icon={<IoPeopleOutline size={24} aria-hidden />}
          tone="bg-blue-500/20 text-blue-400"
        />
        <StatCard
          label="Albums au catalogue"
          value={String(stats.albums.total)}
          icon={<IoAlbumsOutline size={24} aria-hidden />}
          tone="bg-[#10b981]/20 text-[#10b981]"
        />
        <StatCard
          label="Exemplaires en collection"
          value={String(stats.collection.items)}
          icon={<IoLibraryOutline size={24} aria-hidden />}
          tone="bg-purple-500/20 text-purple-400"
        />
        <StatCard
          label="Valeur des collections"
          value={`${stats.collection.value.toFixed(2)} €`}
          icon={<IoStatsChartOutline size={24} aria-hidden />}
          tone="bg-green-500/20 text-green-400"
        />
        <StatCard
          label="Wishlist"
          value={String(stats.wishlist.items)}
          hint="albums souhaités"
          icon={<IoHeartOutline size={24} aria-hidden />}
          tone="bg-red-500/20 text-red-400"
        />
        <StatCard
          label="Photos"
          value={String(stats.collection.photos)}
          hint="pochettes et exemplaires"
          icon={<IoImagesOutline size={24} aria-hidden />}
          tone="bg-amber-500/20 text-amber-400"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="space-y-4 rounded-2xl border border-white/10 bg-[#0a0a0a] p-5">
          <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-widest text-gray-400">
            <IoStatsChartOutline className="text-[#10b981]" size={16} aria-hidden /> Top genres du catalogue
          </h2>
          {stats.topGenres.length === 0 ? (
            <p className="text-sm text-gray-500 italic">Aucun genre pour le moment.</p>
          ) : (
            <ul className="space-y-3">
              {stats.topGenres.map((genre) => (
                <li key={genre.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-gray-200">{genre.name}</span>
                    <span className="text-gray-500">
                      {genre.count} album{genre.count > 1 ? "s" : ""}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/5">
                    <div
                      className="h-full rounded-full bg-[#10b981]"
                      style={{ width: `${Math.round((genre.count / maxGenre) * 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="text-[10px] text-gray-600">{totalGenreAlbums} albums classés dans ces genres</p>
        </section>

        <section className="space-y-4 rounded-2xl border border-white/10 bg-[#0a0a0a] p-5">
          <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-widest text-gray-400">
            <IoLibraryOutline className="text-[#10b981]" size={16} aria-hidden /> Les plus possédés
          </h2>
          {stats.mostOwnedAlbums.length === 0 ? (
            <p className="text-sm text-gray-500 italic">Aucun album possédé pour le moment.</p>
          ) : (
            <ul className="space-y-2">
              {stats.mostOwnedAlbums.map((album) => (
                <li key={album.id} className="flex items-center gap-3 rounded-xl bg-white/5 p-2">
                  <img
                    src={album.coverUrl || "/placeholder.jpg"}
                    alt={`Pochette de ${album.title}`}
                    className="h-10 w-10 shrink-0 rounded-lg object-cover"
                    loading="lazy"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">{album.title}</p>
                    <p className="truncate text-xs text-gray-500">{album.artist}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#10b981]/15 px-2 py-1 text-[10px] font-bold text-[#10b981]">
                    {album.owners} possesseur{album.owners > 1 ? "s" : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="space-y-4 rounded-2xl border border-white/10 bg-[#0a0a0a] p-5">
        <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-widest text-gray-400">
          <IoPersonAddOutline className="text-[#10b981]" size={16} aria-hidden /> Dernières inscriptions
        </h2>
        {stats.latestUsers.length === 0 ? (
          <p className="text-sm text-gray-500 italic">Aucun membre.</p>
        ) : (
          <ul className="divide-y divide-white/5">
            {stats.latestUsers.map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">
                    {u.username || "Sans nom"}{" "}
                    {u.role === "ADMIN" && (
                      <span className="ml-1 rounded-full bg-[#10b981] px-2 py-0.5 text-[9px] font-bold uppercase text-gray-950">
                        admin
                      </span>
                    )}
                  </p>
                  <p className="truncate text-xs text-gray-500">{u.email}</p>
                </div>
                <span className="shrink-0 text-[10px] text-gray-600">
                  {new Date(u.createdAt).toLocaleDateString("fr-FR")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export default AdminStats;
