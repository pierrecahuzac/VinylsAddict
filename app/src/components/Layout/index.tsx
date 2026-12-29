import { useEffect, useRef } from "react";
import { Outlet, useLocation, useNavigationType } from "react-router-dom";
import Header from "../Header";
import NavBar from "../NavBar";
import {
  getScrollPosition,
  saveScrollPosition,
  shouldRestoreScroll,
} from "../../lib/scrollRestore.ts";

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
  [/^\/$/, "Catalogue"],
];

const Layout = () => {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const mainRef = useRef<HTMLElement>(null);
  const title =
    PAGE_TITLES.find(([pattern]) => pattern.test(pathname))?.[1] ?? "Catalogue";

  useEffect(() => {
    document.title = `${title} — Vinyls Addict`;

    const main = mainRef.current;
    if (!main) return;
    main.focus();

    // Retour arrière : on revient à la position précédente. Le contenu se
    // charge en asynchrone (liste, images), donc on réessaie quelques
    // secondes le temps que la page soit assez haute pour l'atteindre.
    const target = shouldRestoreScroll(navigationType)
      ? getScrollPosition(pathname)
      : 0;
    if (target === 0) {
      main.scrollTop = 0;
      return;
    }
    let frames = 0;
    let rafId = 0;
    const restore = () => {
      main.scrollTop = target;
      frames += 1;
      if (main.scrollTop < target && frames < 180) {
        rafId = requestAnimationFrame(restore);
      }
    };
    rafId = requestAnimationFrame(restore);
    return () => cancelAnimationFrame(rafId);
  }, [pathname, navigationType, title]);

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
        onScroll={(e) => saveScrollPosition(pathname, e.currentTarget.scrollTop)}
        className="flex-1 w-full overflow-y-auto bg-[#0a0a0a]"
      >
        <Outlet />
      </main>
      <NavBar />
    </div>
  );
};

export default Layout;
