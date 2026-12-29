-- Styles Discogs fréquents absents de la taxonomie locale : sans ces
-- lignes, la sélection d'une release « Post-Metal / Progressive Metal »
-- retombait sur le générique « metal ». Idempotent (ON CONFLICT).
INSERT INTO "Style" ("id", "name", "genreId", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, s.name, g.id, NOW(), NOW()
FROM "Genre" g
CROSS JOIN (VALUES ('post-metal'), ('progressive metal')) AS s(name)
WHERE g.name = 'rock'
ON CONFLICT ("name") DO NOTHING;
