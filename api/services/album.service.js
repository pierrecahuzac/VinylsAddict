import prisma from "../database/prismaClient.js";
import { DiscogsService, buildEdition, parseReleasedDate } from "./discogs.service.js";

// Sépare la chaîne artiste (joinée par ", ") en noms ; ou accepte un
// tableau de noms.
const splitArtistNames = (artist) => {
  if (Array.isArray(artist)) return artist.map((s) => String(s).trim()).filter(Boolean);
  if (!artist) return [];
  return String(artist)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
};

// Album Prisma (avec `artists: Artist[]`) → payload API : expose
// `artists` (liste des noms) en plus de `artist` (join), pour garder
// la compatibilité avec les consommateurs existants.
export const mapAlbum = (album) => {
  if (!album) return album;
  const names = (album.artists || []).map((a) => a.name);
  return { ...album, artist: names.join(", "), artists: names };
};

const buildWhere = ({ artist, title, q }) => {
  const where = {};
  if (artist) where.artists = { some: { name: String(artist) } };
  if (title) where.title = { equals: String(title), mode: "insensitive" };
  const search = q ? String(q).trim() : "";
  if (search) {
    where.OR = [
      { title: { contains: search, mode: "insensitive" } },
      { artists: { some: { name: { contains: search, mode: "insensitive" } } } },
    ];
  }
  return where;
};

const buildOrderBy = (sort, order) => {
  const direction = order === "asc" ? "asc" : "desc";
  if (sort === "year") return { releaseDate: direction };
  if (sort === "title") return { title: direction };
  // Tri artiste : Prisma ne trie pas par champ d'une relation m-n ;
  // on retombe sur createdAt et on trie en JS dans getAll.
  return { createdAt: direction };
};

// Date de sortie précise : récupération paresseuse, comme le prix
// mémorisé. À l'ouverture d'une fiche, si l'album a un id Discogs mais
// pas encore de mois (les données antérieures à cette colonne), on va
// chercher la date Discogs (`released`) et on complète les champs
// manquants en base. Best-effort : tout échec (429, réseau…) laisse la
// fiche inchangée. Une précision déjà connue — saisie manuelle comprise —
// n'est jamais écrasée (garde-fou `releaseMonth: null` sur l'écriture).
const enrichReleaseDate = async (album) => {
  if (!album?.discogsId || album.releaseMonth !== null) return album;
  if (Number(album.releaseDate) > new Date().getFullYear()) return album;
  try {
    const release = await DiscogsService.getRelease(album.discogsId);
    const parsed = parseReleasedDate(release?.released);
    const data = {};
    const year = album.releaseDate == null ? Number(release?.year) || parsed.year : null;
    if (album.releaseDate == null && Number.isInteger(year)) data.releaseDate = year;
    if (parsed.month != null) {
      data.releaseMonth = parsed.month;
      if (album.releaseDay == null && parsed.day != null) data.releaseDay = parsed.day;
    }
    if (!Object.keys(data).length) return album;
    await prisma.album.updateMany({
      where: { id: album.id, releaseMonth: null },
      data,
    });
    return { ...album, ...data };
  } catch {
    return album;
  }
};

// Édition (couleur du vinyle) : même enrichissement paresseux que la date.
// Beaucoup d'albums antérieurs au champ `color` (ou créés sans passer par la
// sélection Discogs) n'ont aucune couleur alors que leur release Discogs la
// décrit (« Blue [Translucent] », « Clear With Turquoise… »). À l'ouverture
// d'une fiche, on complète si Discogs la connaît — sans jamais écraser une
// couleur saisie à la main (garde-fou `color: null` sur l'écriture).
const enrichEdition = async (album) => {
  if (!album?.discogsId || album.color) return album;
  try {
    const release = await DiscogsService.getRelease(album.discogsId);
    const color = buildEdition(release).color;
    if (!color) return album;
    await prisma.album.updateMany({
      where: { id: album.id, color: null },
      data: { color },
    });
    return { ...album, color };
  } catch {
    return album;
  }
};

// Styles musicaux : même enrichissement paresseux. La quasi-totalité des
// fiches catalogue antérieures à la création auto des styles n'en a aucun
// alors que leur release Discogs les décrit (`styles`). À l'ouverture d'une
// fiche sans style, on lie ceux de Discogs — créés dans la taxonomie s'ils
// sont inconnus, rattachés au genre de l'album (requis par le schéma).
// Jamais d'écrasement : on ne complète que si `styles` est vide.
const enrichStyles = async (album) => {
  if (!album?.discogsId || album.styles?.length) return album;
  const genreId = album.genres?.[0]?.id;
  if (!genreId) return album;
  try {
    const release = await DiscogsService.getRelease(album.discogsId);
    const names = [
      ...new Set((release?.styles || []).map((s) => String(s).trim()).filter(Boolean)),
    ];
    if (!names.length) return album;
    const styles = [];
    for (const name of names) {
      styles.push(
        await prisma.style.upsert({
          where: { name },
          update: {},
          create: { name, genreId },
        }),
      );
    }
    await prisma.album.update({
      where: { id: album.id },
      data: { styles: { connect: styles.map((s) => ({ id: s.id })) } },
    });
    return { ...album, styles };
  } catch {
    return album;
  }
};


// Traduction FR des bios Discogs (souvent en anglais). MyMemory :
// gratuit sans clé, limite ~500 caractères par requête — on découpe
// en morceaux (paragraphes/phrases) et on traduit séquentiellement.
// Best-effort : tout échec retombe sur le texte d'origine du morceau.
const looksFrench = (text) => {
  const en = (text.match(/\b(the|and|from|with|band|was|were|formed)\b/gi) || []).length;
  const fr = (text.match(/\b(le|la|les|des|groupe|formé|fondé|avec|dans)\b/gi) || []).length;
  return fr > en;
};

const translateChunk = async (chunk) => {
  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunk)}&langpair=en|fr`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return chunk;
    const json = await res.json();
    const translated = json?.responseData?.translatedText;
    if (json?.responseStatus !== 200 || !translated || /INVALID|QUOTA|MYMEMORY WARNING/i.test(translated)) {
      return chunk;
    }
    return translated.trim();
  } catch {
    return chunk;
  }
};

const translateToFrench = async (text) => {
  if (!text || looksFrench(text)) return text;
  const chunks = [];
  for (const para of text.split(/\r?\n\r?\n/)) {
    let current = "";
    for (const sentence of para.split(/(?<=[.!?])\s+/)) {
      if ((current + " " + sentence).trim().length > 450) {
        if (current.trim()) chunks.push(current.trim());
        current = sentence;
      } else {
        current = (current + " " + sentence).trim();
      }
    }
    if (current.trim()) chunks.push(current.trim());
  }
  const translated = [];
  for (const chunk of chunks) translated.push(await translateChunk(chunk));
  return translated.join("\n\n");
};

export const AlbumService = {
  enrichReleaseDate,
  enrichEdition,
  enrichStyles,
  getById: async (id) => prisma.album.findUnique({ where: { id }, include: { artists: true } }).then(mapAlbum),
  getUser: async (id) => prisma.user.findUnique({ where: { id } }),
  // Bio d'un artiste : lue en base, sinon récupérée paresseusement
  // depuis Discogs et persistée (best-effort, jamais bloquant).
  getArtistBio: async (name) => {
    const clean = String(name || "").trim();
    if (!clean) return null;
    const existing = await prisma.artist.findUnique({ where: { name: clean } });
    if (existing?.bio) {
      // Bio déjà en base mais en anglais (cache antérieur à la traduction) :
      // on la retraduit une fois et on met à jour.
      if (looksFrench(existing.bio)) return existing.bio;
      const translated = await translateToFrench(existing.bio);
      if (translated !== existing.bio) {
        await prisma.artist.update({ where: { id: existing.id }, data: { bio: translated } });
      }
      return translated;
    }
    const rawBio = await DiscogsService.getArtistBio(clean);
    if (!rawBio) return null;
    // Les bios Discogs sont le plus souvent en anglais : on les traduit
    // en français (MyMemory, gratuit sans clé) avant de les persister —
    // best-effort : en cas d'échec on garde le texte d'origine.
    const bio = await translateToFrench(rawBio);
    await prisma.artist.upsert({ where: { name: clean }, update: { bio }, create: { name: clean, bio } });
    return bio;
  },
  getAll: async ({ artist, title, q, take, skip, sort, order }) =>
    prisma.album.findMany({
      where: buildWhere({ artist, title, q }),
      include: { format: true, genres: true, styles: true, vinylVariant: true, artists: true },
      orderBy: buildOrderBy(sort, order),
      take,
      skip,
    }).then((albums) => {
      const mapped = albums.map(mapAlbum);
      if (sort === "artist") {
        const dir = order === "asc" ? 1 : -1;
        mapped.sort((a, b) => a.artist.localeCompare(b.artist) * dir);
      }
      return mapped;
    }),
  count: async ({ artist, title, q }) =>
    prisma.album.count({ where: buildWhere({ artist, title, q }) }),
  getOne: async (id) => {
    const album = await prisma.album.findUnique({
      where: { id },
      include: { format: true, genres: true, styles: true, vinylVariant: true, artists: true },
    });
    // Ouverture d'une fiche catalogue : complète la date précise,
    // l'édition (couleur) et les styles si Discogs les connaît.
    if (!album) return album;
    const enriched = await enrichReleaseDate(album);
    return mapAlbum(await enrichStyles(await enrichEdition(enriched)));
  },
  create: async (userId, data) => {
    return prisma.$transaction(async (tx) => {
      // Styles bruts Discogs inconnus de notre taxonomie : on les crée
      // (rattachés au genre de l'album, requis par le schéma) et on les
      // lie à l'album — la base de styles grandit à chaque ajout.
      const resolvedStyleIds = new Set(
        Array.isArray(data.styleIds) && data.styleIds.length
          ? data.styleIds
          : data.styleId
            ? [data.styleId]
            : [],
      );
      if (Array.isArray(data.discogsStyleNames) && data.genreId) {
        for (const name of data.discogsStyleNames) {
          const style = await tx.style.upsert({
            where: { name },
            update: {},
            create: { name, genreId: data.genreId },
          });
          resolvedStyleIds.add(style.id);
        }
      }
      const album = await tx.album.create({
        data: {
          title: data.title,
          color: data.color,
          releaseDate: data.parsedYear,
          releaseMonth: data.parsedReleaseMonth ?? null,
          releaseDay: data.parsedReleaseDay ?? null,
          coverUrl: data.coverUrl,
          barCode: data.barCode || null,
          discogsId: data.parsedDiscogsId ?? null,
          editionSize: data.parsedEditionSize,
          creator: { connect: { id: userId } },
          diskNumber: data.parsedDiskNumber,
          trackCount: data.parsedTrackCount,
          vinylVariant: data.variantId ? { connect: { id: data.variantId } } : undefined,
          genres: data.genreId ? { connect: { id: data.genreId } } : undefined,
          styles: resolvedStyleIds.size
            ? { connect: [...resolvedStyleIds].map((id) => ({ id })) }
            : undefined,
          format: data.formatId ? { connect: { id: data.formatId } } : undefined,
        },
        include: { genres: true, artists: true },
      });

      // Artistes de l'album : on crée les Artist inconnus (un par nom,
      // la chaîne `artist` est joinée par ", ") et on les lie à
      // l'album.
      const artistNames = splitArtistNames(data.artist);
      if (artistNames.length) {
        const artistRows = [];
        for (const name of artistNames) {
          const artist = await tx.artist.upsert({
            where: { name },
            update: {},
            create: { name },
          });
          artistRows.push(artist);
        }
        await tx.album.update({
          where: { id: album.id },
          data: { artists: { connect: artistRows.map((a) => ({ id: a.id })) } },
        });
      }

      let userAlbum = null;
      if (data.addAlbumToCollection) {
        userAlbum = await tx.userAlbum.create({
          data: {
            userId,
            albumId: album.id,
            price: data.parsedPrice,
            signed: data.signed === true || data.signed === "true" || data.signed === 1 || data.signed === "1",
            gifted: data.gifted === true || data.gifted === "true" || data.gifted === 1 || data.gifted === "1",
            conditionId: data.conditionId ? data.conditionId : null,
            copyNumber: data.copyNumber ?? null,
            boughtAt: data.parsedBoughtAt,
            notes: data.notes ?? null,
          },
        });
      }
      return { album: mapAlbum(album), userAlbum };
    });
  },
  update: async (id, data) => {
    // L'artiste (si fourni) remplace la liste des artistes de l'album :
    // on résout les noms en rows Artist puis on remplace la relation.
    const { artist, ...rest } = data;
    const updateData = { ...rest };
    if (artist !== undefined) {
      const names = splitArtistNames(artist);
      const rows = [];
      for (const name of names) {
        const a = await prisma.artist.upsert({ where: { name }, update: {}, create: { name } });
        rows.push(a);
      }
      updateData.artists = { set: rows.map((a) => ({ id: a.id })) };
    }
    return prisma.album.update({ where: { id }, data: updateData });
  },
  delete: async (id) => prisma.album.delete({ where: { id } }),

  // Fiche utilisateur (avec album + état) pour l'estimation de prix.
  // Retourne aussi null si l'id est celui d'un Album du catalogue.
  getUserAlbumForPrice: async (id) =>
    prisma.userAlbum.findUnique({
      where: { id },
      include: { album: { include: { artists: true } }, condition: true },
    }),

  // Mémorise l'id Discogs résolu sur l'album ( évite de re-chercher ).
  setDiscogsId: async (id, discogsId) => {
    try {
      await prisma.album.update({ where: { id }, data: { discogsId } });
    } catch (error) {
      console.error("Erreur mise à jour discogsId:", error.message);
    }
  },
};
