import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import {
  formatSortParam,
  parseSortParam,
  type SortState,
} from "../lib/sort.ts";

type SortUpdater = SortState | null | ((current: SortState | null) => SortState | null);

// État de liste (tri + recherche) porté par l'URL : il survit à la
// navigation vers une fiche et au retour arrière, contrairement à un
// useState local que le démontage de la page réinitialise.
export const useListUrlState = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const triParam = searchParams.get("tri");
  // Mémoïsé sur la chaîne brute : parseSortParam crée un nouvel objet à
  // chaque appel — sans ça, les useEffect dépendant de `sort` bouclent
  // à chaque rendu (requêtes API en boucle sur le Catalogue).
  const sort = useMemo(() => parseSortParam(triParam), [triParam]);
  const query = searchParams.get("q") ?? "";

  const setSort = useCallback(
    (updater: SortUpdater) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          const value = typeof updater === "function" ? updater(parseSortParam(prev.get("tri"))) : updater;
          const formatted = formatSortParam(value);
          if (formatted) next.set("tri", formatted);
          else next.delete("tri");
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const setQuery = useCallback(
    (value: string) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value) next.set("q", value);
          else next.delete("q");
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  return { sort, setSort, query, setQuery };
};
