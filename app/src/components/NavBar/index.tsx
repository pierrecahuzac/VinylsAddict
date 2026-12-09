import { Link, useLocation } from "react-router";
import {
  IoLibraryOutline,
  IoHome,
  IoHeartOutline,
  IoStatsChartOutline,
  IoLogIn,
  IoPersonAddOutline,
} from "react-icons/io5";

import { useUser } from "../../contexts/userContext";

const navItem = (active: boolean) =>
  `flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-xl transition-all ${
    active
      ? "text-[#10b981] bg-[#10b981]/10"
      : "text-gray-400 hover:text-white hover:bg-white/5"
  }`;

const NavBar = () => {
  const { userIsLogged } = useUser();
  const { pathname } = useLocation();

  return (
    <nav
      aria-label="Navigation principale"
      className="w-full h-[60px] bg-black text-xl z-10 border-t border-white/10 shrink-0"
    >
      <div className="mx-auto flex h-full w-full max-w-6xl items-center justify-around">
        <Link
          to="/"
          className={navItem(pathname === "/")}
          aria-current={pathname === "/" ? "page" : undefined}
        >
          <IoHome size={18} aria-hidden />
          <span className="text-[9px] font-medium">Accueil</span>
        </Link>

        {!userIsLogged && (
          <>
            <Link
              to="/login"
              className={navItem(pathname === "/login")}
              aria-current={pathname === "/login" ? "page" : undefined}
            >
              <IoLogIn size={18} aria-hidden />
              <span className="text-[9px] font-medium">Connexion</span>
            </Link>
            <Link
              to="/signup"
              className={navItem(pathname === "/signup")}
              aria-current={pathname === "/signup" ? "page" : undefined}
            >
              <IoPersonAddOutline size={18} aria-hidden />
              <span className="text-[9px] font-medium">Inscription</span>
            </Link>
          </>
        )}

        {userIsLogged && (
          <>
            <Link
              to="/collection"
              className={navItem(pathname.startsWith("/collection"))}
              aria-current={pathname.startsWith("/collection") ? "page" : undefined}
            >
              <IoLibraryOutline size={18} aria-hidden />
              <span className="text-[9px] font-medium">Collection</span>
            </Link>
            <Link
              to="/wishlist"
              className={navItem(pathname === "/wishlist")}
              aria-current={pathname === "/wishlist" ? "page" : undefined}
            >
              <IoHeartOutline size={18} aria-hidden />
              <span className="text-[9px] font-medium">Wishlist</span>
            </Link>
            <Link
              to="/my-stats"
              className={navItem(pathname === "/my-stats")}
              aria-current={pathname === "/my-stats" ? "page" : undefined}
            >
              <IoStatsChartOutline size={18} aria-hidden />
              <span className="text-[9px] font-medium">Stats</span>
            </Link>
          </>
        )}
      </div>
    </nav>
  );
};

export default NavBar;
