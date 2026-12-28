-- Date de sortie précise : mois et jour optionnels en plus de l'année.
--
-- Discogs fournit `released` au niveau de précision connu ("1995-06-13",
-- "1995-06" ou "1995"). On stocke ce qui est connu :
--   "releaseDate"  = année (existant, sert au tri — inchangé)
--   "releaseMonth" = 1-12 ou NULL
--   "releaseDay"   = 1-31 ou NULL
--
-- Migration additive : colonnes optionnelles, aucune donnée existante
-- modifiée. Les anciennes fiches sont complétées en paresseux à leur
-- prochaine ouverture (comme le prix mémorisé).
ALTER TABLE "Album" ADD COLUMN "releaseMonth" INTEGER;
ALTER TABLE "Album" ADD COLUMN "releaseDay" INTEGER;
