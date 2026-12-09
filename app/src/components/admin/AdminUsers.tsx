import { useEffect, useMemo, useRef, useState } from "react";
import { AxiosError } from "axios";
import {
  IoSearchOutline,
  IoTrashOutline,
  IoWarningOutline,
} from "react-icons/io5";

import api from "../../lib/axios";
import { useUser } from "../../contexts/userContext";
import useToast from "../../hooks/useToast";
import { useModalA11y } from "../../hooks/useModalA11y";
import Pagination from "../Pagination";
import type { AdminUser } from "../../types/admin";

interface ModaleProps {
  setModaleUser: (value: boolean) => void;
  userId: string;
  refresh: () => Promise<void>;
}

const UserModal = ({ setModaleUser, userId, refresh }: ModaleProps) => {
  const { user: currentUser } = useUser();
  const { onError, onSuccess } = useToast();
  const [userData, setUserData] = useState<AdminUser | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);

  useModalA11y(modalRef, () => setModaleUser(false));

  const userToFetch = async () => {
    try {
      const response = await api.get<AdminUser>(`/users/${userId}`);
      setUserData(response.data);
    } catch (error) {
      onError("Une erreur s'est produite lors de la récupération des informations utilisateur");
      console.error(error);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    userToFetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const handleUserConnection = async (canConnect: boolean) => {
    try {
      await api.put(`/users/${userId}/status`, { canConnect });
      onSuccess("Statut mis à jour avec succès");
      if (userData) setUserData({ ...userData, canConnect });
      await refresh();
    } catch (error) {
      const axiosError = error as AxiosError<{ message?: string }>;
      onError(axiosError.response?.data?.message || "Erreur lors de la mise à jour de l'autorisation");
      console.error(error);
    }
  };

  const handleUserRole = async (role: string) => {
    try {
      await api.put(`/users/${userId}/role`, { role });
      onSuccess("Rôle mis à jour avec succès");
      if (userData) setUserData({ ...userData, role });
      await refresh();
    } catch (error) {
      const axiosError = error as AxiosError<{ message?: string }>;
      onError(axiosError.response?.data?.message || "Erreur lors du changement de rôle");
      console.error(error);
    }
  };

  const handleDeleteUser = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    try {
      setDeleting(true);
      await api.delete(`/users/${userId}`);
      onSuccess("Utilisateur supprimé, données anonymisées");
      setModaleUser(false);
      await refresh();
    } catch (error) {
      const axiosError = error as AxiosError<{ message?: string }>;
      onError(axiosError.response?.data?.message || "Erreur lors de la suppression de l'utilisateur");
      console.error(error);
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  return (
    <div
      ref={modalRef}
      role="dialog"
      aria-modal="true"
      aria-label="Gestion de l'utilisateur"
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="my-8 w-full max-w-lg rounded-2xl border border-white/10 bg-white/5 shadow-2xl">
        <div className="space-y-5 p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <p className="ml-1 text-[10px] font-black uppercase tracking-widest text-gray-500">
                ID Utilisateur
              </p>
              <div className="font-mono text-xs text-white">{userId}</div>
            </div>
            <div className="space-y-1">
              <p className="ml-1 text-[10px] font-black uppercase tracking-widest text-gray-500">
                Nom d'utilisateur
              </p>
              <div className="text-white">{userData?.username || "Chargement..."}</div>
            </div>
          </div>

          <div className="space-y-1">
            <p className="ml-1 text-[10px] font-black uppercase tracking-widest text-gray-500">
              Email :
            </p>
            <div className="text-white">{userData?.email || "..."}</div>
          </div>

          <div className="space-y-1">
            <label htmlFor="admin-user-role" className="ml-1 text-[10px] font-black uppercase tracking-widest text-gray-500">
              Rôle
            </label>
            {userData && (
              <select
                id="admin-user-role"
                value={userData.role || "USER"}
                onChange={(e) => handleUserRole(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0a0a0a] p-3 text-white transition-all focus:border-[#10b981] focus:outline-none"
              >
                <option value="ADMIN">Administrateur</option>
                <option value="USER">Utilisateur</option>
              </select>
            )}
          </div>

          <div className="space-y-1">
            <label htmlFor="admin-user-connection" className="ml-1 text-[10px] font-black uppercase tracking-widest text-gray-500">
              Autorisation de connexion
            </label>
            {userData && (
              <select
                id="admin-user-connection"
                value={userData.canConnect ? "true" : "false"}
                onChange={(e) => handleUserConnection(e.target.value === "true")}
                className="w-full rounded-xl border border-white/10 bg-[#0a0a0a] p-3 text-white transition-all focus:border-[#10b981] focus:outline-none"
              >
                <option value="true">Autorisé (Oui)</option>
                <option value="false">Bloqué (Non)</option>
              </select>
            )}
          </div>

          {currentUser?.id !== userId && (
            <div className="border-t border-red-500/20 pt-5">
              <p className="mb-3 flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-red-400">
                <IoWarningOutline size={14} aria-hidden /> Zone dangereuse
              </p>
              {confirmDelete ? (
                <div className="space-y-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4">
                  <p className="text-sm text-gray-300">
                    Supprimer définitivement cet utilisateur ? Sa collection, sa wishlist et ses
                    photos seront effacées. Ses vinyles créés resteront au catalogue, anonymisés.
                  </p>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      disabled={deleting}
                      className="flex-1 rounded-xl bg-white/5 px-4 py-3 font-bold text-white transition-colors hover:bg-white/10 disabled:opacity-50"
                    >
                      ANNULER
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteUser}
                      disabled={deleting}
                      className="flex-1 rounded-xl bg-red-600 px-4 py-3 font-black text-white transition-colors hover:bg-red-700 disabled:opacity-50"
                    >
                      {deleting ? "SUPPRESSION..." : "CONFIRMER"}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleDeleteUser}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 font-bold text-white transition-colors hover:bg-red-700"
                >
                  <IoTrashOutline size={18} aria-hidden /> SUPPRIMER L'UTILISATEUR
                </button>
              )}
            </div>
          )}

          <div className="sticky bottom-0 flex gap-4 bg-white/5 pt-4 pb-2">
            <button
              type="button"
              onClick={() => setModaleUser(false)}
              className="flex-1 rounded-2xl bg-[#10b981] px-4 py-4 font-black text-gray-950 shadow-xl transition-all hover:bg-amber-400 active:scale-95"
            >
              FERMER
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const AdminUsers = () => {
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [modaleUser, setModaleUser] = useState(false);
  const [userToModify, setUserToModify] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const { onError } = useToast();

  const getAllUsers = async () => {
    try {
      const response = await api.get<{ users: AdminUser[] }>("/users");
      setUsers(response.data.users);
    } catch (error) {
      onError("Impossible de récupérer la liste des utilisateurs");
      console.error(error);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    getAllUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openUserDatas = (userId: string) => {
    setUserToModify(userId);
    setModaleUser(true);
  };

  const filteredUsers = useMemo(() => {
    const list = users ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (u) =>
        (u.username || "").toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q),
    );
  }, [users, query]);

  const paginatedUsers = filteredUsers.slice(
    page * pageSize,
    (page + 1) * pageSize,
  );

  return (
    <section className="mb-20 flex flex-col gap-4">
      {modaleUser && (
        <UserModal setModaleUser={setModaleUser} userId={userToModify} refresh={getAllUsers} />
      )}

      <div className="flex flex-col gap-3 px-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-xl font-semibold text-white">
          Gestion des membres{" "}
          <span className="text-sm font-normal text-gray-500">
            ({filteredUsers.length} membre(s))
          </span>
        </h2>
        <div className="relative">
          <IoSearchOutline
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-gray-500"
            size={18}
          />
          <input
            type="search"
            aria-label="Rechercher un utilisateur"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            placeholder="Rechercher un nom ou un email..."
            className="w-full rounded-xl border border-white/10 bg-[#0a0a0a] py-2.5 pr-3 pl-10 text-sm text-white placeholder:text-gray-600 focus:border-[#10b981] focus:outline-none sm:w-72"
          />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {users === null
          ? (
            <div role="status" className="flex flex-col gap-3">
              <span className="sr-only">Chargement des utilisateurs…</span>
              {Array.from({ length: 5 }).map((_, index) => (
                <div
                  key={`skeleton-${index}`}
                  aria-hidden="true"
                  className="h-[74px] animate-pulse rounded-xl border border-white/10 bg-white/5"
                />
              ))}
            </div>
          )
          : paginatedUsers.map((u) => (
            <button
              key={u.id}
              type="button"
              data-id={u.id}
              onClick={() => openUserDatas(u.id)}
              className="group flex w-full items-center justify-between rounded-xl border border-white/10 bg-[#0a0a0a] p-4 text-left transition-colors hover:border-[#10b981]/50"
            >
              <div className="flex min-w-0 flex-col">
                <span className="truncate font-bold text-white transition-colors group-hover:text-[#10b981]">
                  {u.username || "Sans nom"}
                </span>
                <span className="truncate text-xs text-gray-500">{u.email}</span>
              </div>

              <div className="flex shrink-0 items-center gap-3">
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                    u.role === "ADMIN" ? "bg-[#10b981] text-gray-950" : "bg-white/5 text-gray-400"
                  }`}
                >
                  {u.role}
                </span>

                <div
                  className={`h-3 w-3 rounded-full border-2 border-white/10 ${
                    u.canConnect ? "bg-green-500" : "bg-red-500"
                  }`}
                  title={u.canConnect ? "Accès autorisé" : "Accès bloqué"}
                >
                  <span className="sr-only">
                    {u.canConnect ? "Accès autorisé" : "Accès bloqué"}
                  </span>
                </div>
              </div>
            </button>
          ))}
      </div>

      {users !== null && paginatedUsers.length === 0 && (
        <p className="py-10 text-center text-gray-500 italic">
          Aucun membre ne correspond à cette recherche.
        </p>
      )}

      {users !== null && (
        <Pagination
          page={page}
          pageSize={pageSize}
          total={filteredUsers.length}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(0);
          }}
        />
      )}
    </section>
  );
};

export default AdminUsers;
