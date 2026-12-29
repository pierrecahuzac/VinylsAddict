import prisma from "../database/prismaClient.js";
import { DiscogsService, parseReleasedDate } from "./discogs.service.js";

const buildWhere = ({ artist, title, q }) => {
  const where = {};
  if (artist) where.artist = { equals: String(artist), mode: "insensitive" };
  if (title) where.title = { equals: String(title), mode: "insensitive" };
  const search = q ? String(q).trim() : "";
  if (search) {
    where.OR = [
      { title: { contains: search, mode: "insensitive" } },
      { artist: { contains: search, mode: "insensitive" } },
    ];
  }
  return where;
};

const buildOrderBy = (sort, order) => {
  const direction = order === "asc" ? "asc" : "desc";
  if (sort === "year") return { releaseDate: direction };
  if (sort === "artist") return { artist: direction };
  if (sort === "title") return { title: direction };
  return { createdAt: "desc" };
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

export const AlbumService = {
  enrichReleaseDate,
  getById: async (id) => prisma.album.findUnique({ where: { id } }),
  getUser: async (id) => prisma.user.findUnique({ where: { id } }),
  getAll: async ({ artist, title, q, take, skip, sort, order }) =>
    prisma.album.findMany({
      where: buildWhere({ artist, title, q }),
      include: { format: true, genres: true, styles: true, vinylVariant: true },
      orderBy: buildOrderBy(sort, order),
      take,
      skip,
    }),
  count: async ({ artist, title, q }) =>
    prisma.album.count({ where: buildWhere({ artist, title, q }) }),
  getOne: async (id) => {
    const album = await prisma.album.findUnique({
      where: { id },
      include: { format: true, genres: true, styles: true, vinylVariant: true },
    });
    // Ouverture d'une fiche catalogue : complète la date précise si
    // Discogs la connaît (voir enrichReleaseDate).
    return album ? enrichReleaseDate(album) : album;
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
          artist: data.artist,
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
        include: { genres: true },
      });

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
      return { album, userAlbum };
    });
  },
  update: async (id, data) => prisma.album.update({ where: { id }, data }),
  delete: async (id) => prisma.album.delete({ where: { id } }),

  // Fiche utilisateur (avec album + état) pour l'estimation de prix.
  // Retourne aussi null si l'id est celui d'un Album du catalogue.
  getUserAlbumForPrice: async (id) =>
    prisma.userAlbum.findUnique({
      where: { id },
      include: { album: true, condition: true },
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
