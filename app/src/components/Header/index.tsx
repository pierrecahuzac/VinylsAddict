import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import {
  IoLogOutOutline,
  IoBuild,
  IoSunnyOutline,
  IoMoonOutline,
  IoMenuOutline,
} from "react-icons/io5";
import { useUser } from "../../contexts/userContext";
import { useTheme } from "../../contexts/themeContext";

const menuItem =
  "w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium text-gray-300 hover:text-white hover:bg-white/10 transition-colors";

const Header = () => {
  const { user, userIsLogged, logout } = useUser();
  const { theme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const burgerRef = useRef<HTMLButtonElement>(null);

  // Échap ferme le panneau et rend le focus au bouton burger
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        burgerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <header className="relative w-full h-16 bg-black border-b border-white/10 shrink-0">
      <div className="mx-auto flex h-full w-full max-w-6xl items-center justify-between px-4">
        <Link
          to="/"
          aria-label="VA — Vinyls Addict, accueil"
          className="text-primary font-black italic text-lg tracking-tighter cursor-pointer select-none"
        >
          V<span className="text-white">A</span>
        </Link>

        <div className="flex items-center gap-4">
          <button
            onClick={toggleTheme}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/5 border border-white/10 text-gray-300 hover:text-white hover:bg-white/10 transition-all"
            aria-label={theme === "dark" ? "Activer le thème clair" : "Activer le thème sombre"}
            title={theme === "dark" ? "Thème clair" : "Thème sombre"}
          >
            {theme === "dark" ? (
              <IoSunnyOutline size={18} aria-hidden />
            ) : (
              <IoMoonOutline size={18} aria-hidden />
            )}
          </button>

          {/* Desktop : boutons directs */}
          <div className="hidden sm:flex items-center gap-4">
            {user && user.role === "ADMIN" && (
              <Link
                to="/dashboard"
                aria-label="Tableau de bord administrateur"
                title="Tableau de bord administrateur"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#10b981] text-gray-950 font-bold text-sm hover:scale-105 transition-transform"
              >
                <IoBuild aria-hidden />
              </Link>
            )}
            {userIsLogged && user && (
              <>
                <Link
                  to="/profile"
                  aria-label="Mon profil"
                  title="Mon profil"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#10b981] text-gray-950 font-bold text-sm hover:scale-105 transition-transform"
                >
                  {user.username[0].toUpperCase()}
                </Link>

                <button
                  onClick={logout}
                  className="text-gray-400 hover:text-red-500 transition-colors p-1"
                  aria-label="Se déconnecter"
                >
                  <IoLogOutOutline size={24} aria-hidden />
                </button>
              </>
            )}
          </div>

          {/* Mobile : menu burger */}
          <button
            ref={burgerRef}
            onClick={() => setMenuOpen((o) => !o)}
            className="sm:hidden flex h-9 w-9 items-center justify-center rounded-full bg-white/5 border border-white/10 text-gray-300 hover:text-white hover:bg-white/10 transition-all"
            aria-label="Menu"
            aria-expanded={menuOpen}
            aria-controls="header-menu"
            title="Menu"
          >
            <IoMenuOutline size={20} aria-hidden />
          </button>
        </div>
      </div>

      {menuOpen && (
        <>
          <div
            className="sm:hidden fixed inset-0 bg-black/60 z-40"
            onClick={() => setMenuOpen(false)}
            aria-hidden="true"
          />
          <div
            id="header-menu"
            className="sm:hidden absolute right-4 top-full mt-2 w-60 bg-[#111] border border-white/10 rounded-2xl shadow-2xl p-2 flex flex-col gap-1 z-50"
          >
            {userIsLogged && user && (
              <>
                <Link
                  to="/profile"
                  onClick={() => setMenuOpen(false)}
                  className={`${menuItem} text-white font-semibold`}
                >
                  👤 {user.username}
                </Link>
                {user.role === "ADMIN" && (
                  <Link
                    to="/dashboard"
                    onClick={() => setMenuOpen(false)}
                    className={menuItem}
                  >
                    🛡 Administration
                  </Link>
                )}
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    logout();
                  }}
                  className={menuItem}
                >
                  Déconnexion
                </button>
                <div className="border-t border-white/10 my-1" />
              </>
            )}

            {!userIsLogged && (
              <>
                <Link
                  to="/login"
                  onClick={() => setMenuOpen(false)}
                  className={`${menuItem} text-white font-semibold`}
                >
                  🔑 Connexion
                </Link>
                <Link
                  to="/signup"
                  onClick={() => setMenuOpen(false)}
                  className={menuItem}
                >
                  ✨ Inscription
                </Link>
                <div className="border-t border-white/10 my-1" />
              </>
            )}
            <Link to="/cgu" onClick={() => setMenuOpen(false)} className={menuItem}>
              Conditions générales d'utilisation
            </Link>
            <Link
              to="/mentions-legales"
              onClick={() => setMenuOpen(false)}
              className={menuItem}
            >
              Mentions légales
            </Link>
          </div>
        </>
      )}
    </header>
  );
};

export default Header;
