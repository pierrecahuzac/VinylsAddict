-- Dernier prix de marché Discogs connu, mémorisé localement.
--
-- Deux raisons :
--   1. quota — on ne re-demande le prix qu'à l'ouverture d'une fiche, et le
--      chiffre reste utilisable partout ailleurs (valeur de la collection
--      calculée en SQL, 0 requête Discogs) ;
--   2. fiabilité — si Discogs renvoie 429 / est hors service, on affiche le
--      dernier prix récupéré plutôt que « aucun prix ».
--
-- "marketPrice"     = valeur de revente estimée (EUR)
-- "marketPriceAt"   = date de récupération (affichée : « prix du 27/12 »)
-- "marketPriceLabel"= état de référence utilisé pour l'estimation (ex. « VG+ »)
--
-- Migration additive : colonnes optionnelles, aucune donnée existante
-- modifiée, aucun changement cassant.
ALTER TABLE "Album" ADD COLUMN "marketPrice" DOUBLE PRECISION;
ALTER TABLE "Album" ADD COLUMN "marketPriceAt" TIMESTAMP(3);
ALTER TABLE "UserAlbum" ADD COLUMN "marketPrice" DOUBLE PRECISION;
ALTER TABLE "UserAlbum" ADD COLUMN "marketPriceAt" TIMESTAMP(3);
ALTER TABLE "UserAlbum" ADD COLUMN "marketPriceLabel" TEXT;
