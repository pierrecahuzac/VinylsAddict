-- Les artistes d'un album ne sont plus une colonne unique (chaîne joinée
-- par ", ") : chaque nom d'artiste devient une ligne Artist, reliée à
-- l'album par la table de liaison _AlbumArtists. Migration des données :
-- on repart de la colonne artist existante, on split sur ",", on crée
-- les Artist distincts puis on lie chaque album à ses artistes.
-- Exemple : "Hypno5e, A Backward Glance On A Travel Road" devient deux
-- Artist rows, toutes deux liées au même album.

-- CreateTable
CREATE TABLE "Artist" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "Artist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_AlbumArtists" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_AlbumArtists_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "Artist_name_key" ON "Artist"("name");

-- CreateIndex
CREATE INDEX "_AlbumArtists_B_index" ON "_AlbumArtists"("B");

-- AddForeignKey
ALTER TABLE "_AlbumArtists" ADD CONSTRAINT "_AlbumArtists_A_fkey" FOREIGN KEY ("A") REFERENCES "Album"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_AlbumArtists" ADD CONSTRAINT "_AlbumArtists_B_fkey" FOREIGN KEY ("B") REFERENCES "Artist"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Seed : artistes distinctes issues des anciennes valeurs de la colonne artist
INSERT INTO "Artist" ("id", "name")
SELECT gen_random_uuid()::text, trim(artist)
FROM (
    SELECT DISTINCT unnest(string_to_array(artist, ',')) AS artist
    FROM "Album"
) s
ON CONFLICT ("name") DO NOTHING;

-- Liaison album <-> artistes (un album peut citer plusieurs artistes)
INSERT INTO "_AlbumArtists" ("A", "B")
SELECT a.id, ar.id
FROM "Album" a
CROSS JOIN LATERAL unnest(string_to_array(a.artist, ',')) AS t(artist)
JOIN "Artist" ar ON ar.name = trim(t.artist);

-- DropColumn
ALTER TABLE "Album" DROP COLUMN "artist";
