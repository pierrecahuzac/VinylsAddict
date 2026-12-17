import { useEffect, useRef } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import Header from "../Header";
import NavBar from "../NavBar";

const PAGE_TITLES: Array<[RegExp, string]> = [
  [/^\/collection\/album\//, "Détail du vinyle"],
  [/^\/collection$/, "Ma collection"],
  [/^\/wishlist$/, "Ma wishlist"],
  [/^\/dashboard$/, "Administration"],
  [/^\/profile$/, "Mon profil"],
  [/^\/my-stats$/, "Mes statistiques"],
  [/^\/album\//, "Fiche album"],
  [/^\/artist\//, "Artiste"],
  [/^\/versions\//, "Versions"],
  [/^\/login$/, "Connexion"],
  [/^\/signup$/, "Inscription"],
  [/^\/forgot-password$/, "Mot de passe oublié"],
  [/^\/reset-password$/, "Réinitialisation du mot de passe"],
  [/^\/mentions-legales$/, "Mentions légales"],
  [/^\/$/, "Catalogue"],
];

const Layout = () => {
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const title =
    PAGE_TITLES.find(([pattern]) => pattern.test(pathname))?.[1] ?? "Catalogue";

  useEffect(() => {
    document.title = `${title} — Vinyls Addict`;

    const main = mainRef.current;
    if (main) {
      main.focus();
      main.scrollTop = 0;
    }
  }, [pathname, title]);

  return (
    <div className="flex flex-col h-dvh w-full  bg-black  shadow-2xl">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-[100] focus:rounded-lg focus:bg-[#10b981] focus:px-4 focus:py-2 focus:font-bold focus:text-gray-950"
      >
        Aller au contenu
      </a>
      <Header />
      <div aria-live="polite" className="sr-only">
        {title}
      </div>
      <main
        ref={mainRef}
        id="main-content"
        tabIndex={0}
        className="flex-1 w-full overflow-y-auto bg-[#0a0a0a]"
      >
        <Outlet />
        <footer className="hidden sm:flex items-center justify-center gap-6 py-5 border-t border-white/10 text-xs text-gray-500">
          <Link to="/cgu" className="hover:text-white transition-colors">
            Conditions générales d'utilisation
          </Link>
          <Link to="/mentions-legales" className="hover:text-white transition-colors">
            Mentions légales
          </Link>
        </footer>
      </main>
      <NavBar />
    </div>
  );
};

export default Layout;
