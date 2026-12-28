import prisma from "../database/prismaClient.js";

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

export const AlbumService = {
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
  getOne: async (id) =>
    prisma.album.findUnique({
      where: { id },
      include: { format: true, genres: true, styles: true, vinylVariant: true },
    }),
  create: async (userId, data) => {
    return prisma.$transaction(async (tx) => {
      const album = await tx.album.create({
        data: {
          title: data.title,
          color: data.color,
          artist: data.artist,
          releaseDate: data.parsedYear,
          coverUrl: data.coverUrl,
          barCode: data.barCode || null,
          discogsId: data.parsedDiscogsId ?? null,
          editionSize: data.parsedEditionSize,
          creator: { connect: { id: userId } },
          diskNumber: data.parsedDiskNumber,
          trackCount: data.parsedTrackCount,
          vinylVariant: data.variantId ? { connect: { id: data.variantId } } : undefined,
          genres: data.genreId ? { connect: { id: data.genreId } } : undefined,
          styles: data.styleId ? { connect: { id: data.styleId } } : undefined,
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
