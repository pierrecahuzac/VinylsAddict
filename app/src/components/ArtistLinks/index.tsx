import { Fragment } from "react";
import { useNavigate } from "react-router-dom";
import { splitArtistNames } from "../../lib/artist";

interface ArtistLinksProps {
  artist?: string | null;
  /** Classe appliquée à chaque lien (style du contexte d'affichage). */
  className?: string;
}

// Rend les artistes d'un album comme liens vers leur discographie
// (/artist/:nom). Le champ artist est une chaîne joinée par ", "
// ("Hypno5e, A Backward …") : chaque nom devient son propre lien.
const ArtistLinks = ({ artist, className = "" }: ArtistLinksProps) => {
  const navigate = useNavigate();
  const names = splitArtistNames(artist);
  if (names.length === 0) return null;
  return (
    <>
      {names.map((name, i) => (
        <Fragment key={name}>
          {i > 0 ? ", " : null}
          <button
            type="button"
            onClick={() => navigate(`/artist/${encodeURIComponent(name)}`)}
            className={className}
          >
            {name}
          </button>
        </Fragment>
      ))}
    </>
  );
};

export default ArtistLinks;
