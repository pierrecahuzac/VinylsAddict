import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import axios, { AxiosError } from "axios";
import {
  IoAlbumsOutline,
  IoBuild,
  IoPeopleOutline,
  IoPricetagsOutline,
  IoStatsChartOutline,
} from "react-icons/io5";

import useToast from "../../hooks/useToast";
import AdminStats from "../../components/admin/AdminStats";
import AdminUsers from "../../components/admin/AdminUsers";
import AdminAlbums from "../../components/admin/AdminAlbums";
import AdminMetadata from "../../components/admin/AdminMetadata";

type AdminTab = "stats" | "users" | "albums" | "metadata";

const TABS: { key: AdminTab; label: string; icon: React.ReactNode }[] = [
  { key: "stats", label: "Statistiques", icon: <IoStatsChartOutline size={16} aria-hidden /> },
  { key: "users", label: "Membres", icon: <IoPeopleOutline size={16} aria-hidden /> },
  { key: "albums", label: "Albums", icon: <IoAlbumsOutline size={16} aria-hidden /> },
  { key: "metadata", label: "Métadonnées", icon: <IoPricetagsOutline size={16} aria-hidden /> },
];

const Dashboard = () => {
  const [tab, setTab] = useState<AdminTab>("stats");
  const [isAdmin, setIsAdmin] = useState(false);
  const navigate = useNavigate();
  const { onError } = useToast();

  useEffect(() => {
    const verifyUserRole = async () => {
      try {
        const response = await axios.get<{ role: string }>(
          `${import.meta.env.VITE_BACKEND_URL_DEV}/users/role`,
          { withCredentials: true },
        );
        if (response.data.role !== "ADMIN") {
          onError("Accès refusé");
          navigate("/");
          return;
        }
        setIsAdmin(true);
      } catch (error) {
        const axiosError = error as AxiosError;
        console.error(
          "Erreur de vérification du rôle:",
          axiosError.response?.data || axiosError.message,
        );
        navigate("/");
      }
    };
    verifyUserRole();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="mx-auto flex min-h-full w-full max-w-6xl flex-col gap-6 bg-black p-4">
      <header className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="flex items-center gap-2 text-3xl font-bold text-white">
            <IoBuild className="text-[#10b981]" aria-hidden />
            Administration
          </h1>
          <p className="text-sm text-gray-400 italic">
            Tout gérer au même endroit : membres, catalogue, référentiels et statistiques.
          </p>
        </div>

        <nav className="flex flex-wrap gap-2">
          {TABS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                tab === item.key
                  ? "bg-[#10b981] text-gray-950"
                  : "border border-white/10 bg-white/5 text-gray-300 hover:text-white"
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      {isAdmin ? (
        <section>
          {tab === "stats" && <AdminStats />}
          {tab === "users" && <AdminUsers />}
          {tab === "albums" && <AdminAlbums />}
          {tab === "metadata" && <AdminMetadata />}
        </section>
      ) : (
        <p role="status" className="animate-pulse py-10 text-center text-[#10b981]">
          Vérification des droits d'accès...
        </p>
      )}
    </div>
  );
};

export default Dashboard;
