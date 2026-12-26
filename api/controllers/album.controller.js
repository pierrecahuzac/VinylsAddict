import { AlbumService } from "../services/album.service.js";

const AlbumController = {
  getOneAlbum: async (req, res) => {
    try {
      const albumId = req.params.id;
      const album = await AlbumService.getOne(albumId);
      if (!album) {
        return res.status(404).json({ message: "No album find with this id" });
      }
      // Créateur ou admin : seul droit d'édition/suppression affiché sur la
      // fiche — l'uuid du créateur n'est jamais exposé au public.
      let isOwner = false;
      if (req.userId) {
        if (album.userId === req.userId) {
          isOwner = true;
        } else {
          const requester = await AlbumService.getUser(req.userId);
          isOwner = requester?.role === "ADMIN";
        }
      }
      delete album.userId;
      delete album.creator;
      return res.status(200).json({ ...album, isOwner });
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: "Erreur serveur lors de la récupération des données." });
    }
  },
  getAllAlbums: async (req, res) => {
    try {
      const { artist, title, q } = req.query;
      const take = Math.min(Math.max(parseInt(req.query.take) || 100, 1), 200);
      const skip = Math.max(parseInt(req.query.skip) || 0, 0);
      const sort = ["year", "title", "artist"].includes(req.query.sort)
        ? req.query.sort
        : undefined;
      const order = ["asc", "desc"].includes(req.query.order)
        ? req.query.order
        : undefined;

      const [albums, total] = await Promise.all([
        AlbumService.getAll({ artist, title, q, take, skip, sort, order }),
        AlbumService.count({ artist, title, q }),
      ]);
      if (typeof res.setHeader === "function") {
        res.setHeader("X-Total-Count", String(total));
      }
      const sanitized = albums.map((a) => {
        const { userId, ...rest } = a;
        return rest;
      });
      return res.status(200).json(sanitized);
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: "Erreur serveur lors de la récupération des données." });
    }
  },

  create: async (req, res) => {
    try {
      const userId = req.userId;

      const {
        title,
        artist,
        year,
        genreId,
        styleId,
        conditionId,
        variantId,
        coverUrl,
        color,
        price,
        addAlbumToCollection,
        signed,
        gifted,
        diskNumber,
        diskCount,
        trackCount,
        formatId,
        barCode,
        discogsId,
        editionSize,
        copyNumber,
        boughtAt,
        notes,
      } = req.body;

      if (!title || !artist || !formatId) {
        return res.status(400).json({ message: "title, artist et formatId sont requis." });
      }
      const parsedYear = year ? Number(year) : null;
      const parsedDiskNumber = diskNumber || diskCount ? Number(diskNumber || diskCount) : null;
      const parsedTrackCount = trackCount ? Number(trackCount) : null;
      if ([parsedYear, parsedDiskNumber, parsedTrackCount].some((v) => v !== null && Number.isNaN(v))) {
        return res.status(400).json({ message: "year, diskNumber et trackCount doivent être numériques." });
      }
      const parsedPrice = price !== undefined && price !== null && price !== "" ? Number(price) : null;
      if (parsedPrice !== null && Number.isNaN(parsedPrice)) {
        return res.status(400).json({ message: "price doit être numérique." });
      }
      const parsedEditionSize = editionSize !== undefined && editionSize !== null && editionSize !== "" ? Number(editionSize) : null;
      if (parsedEditionSize !== null && (!Number.isInteger(parsedEditionSize) || parsedEditionSize < 1)) {
        return res.status(400).json({ message: "editionSize doit être un entier positif." });
      }
      const parsedBoughtAt = boughtAt ? new Date(boughtAt) : null;
      if (parsedBoughtAt && Number.isNaN(parsedBoughtAt.getTime())) {
        return res.status(400).json({ message: "boughtAt doit être une date valide." });
      }
      const parsedDiscogsId =
        discogsId !== undefined && discogsId !== null && discogsId !== ""
          ? Number(discogsId)
          : null;
      if (parsedDiscogsId !== null && (Number.isNaN(parsedDiscogsId) || parsedDiscogsId <= 0)) {
        return res.status(400).json({ message: "discogsId doit être un entier positif." });
      }

      const result = await AlbumService.create(userId, {
        title,
        artist,
        color,
        coverUrl,
        barCode,
        parsedYear,
        parsedDiskNumber,
        parsedTrackCount,
        parsedPrice,
        genreId,
        styleId,
        variantId,
        formatId,
        conditionId,
        addAlbumToCollection,
        signed,
        gifted,
        parsedEditionSize,
        parsedDiscogsId,
        copyNumber: copyNumber ? String(copyNumber).trim() : null,
        parsedBoughtAt,
        notes: notes ? String(notes).trim() : null,
      });

      return res.status(201).json({
        message: result.userAlbum
          ? "Album créé et ajouté en collection !"
          : "Album créé !",
        album: result.album,
        userAlbum: result.userAlbum,
      });
    } catch (error) {
      console.error(error);
      return res.status(500).json({
        message: "Erreur lors de la création de l'album.",
      });
    }
  },

  update: async (req, res) => {
    try {
      const { id } = req.params;
      const { title, artist, year, color, coverUrl, editionSize } = req.body;

      const existing = await AlbumService.getById(id);
      if (!existing) return res.status(404).json({ message: "Album introuvable." });

      const requester = await AlbumService.getUser(req.userId);
      if (requester?.role !== "ADMIN" && existing.userId !== req.userId) {
        return res.status(403).json({ message: "Non autorisé." });
      }

      const parsedEditionSize = editionSize !== undefined && editionSize !== null && editionSize !== "" ? Number(editionSize) : null;
      if (parsedEditionSize !== null && (!Number.isInteger(parsedEditionSize) || parsedEditionSize < 1)) {
        return res.status(400).json({ message: "editionSize doit être un entier positif." });
      }

      const album = await AlbumService.update(id, {
        title,
        artist,
        releaseDate: year ? parseInt(year) : null,
        color,
        coverUrl,
        editionSize: editionSize === undefined ? undefined : parsedEditionSize,
      });

      return res.status(200).json({ message: "Album mis à jour.", album });
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: "Erreur lors de la mise à jour." });
    }
  },

  delete: async (req, res) => {
    try {
      const { id } = req.params;

      const existing = await AlbumService.getById(id);
      if (!existing) return res.status(404).json({ message: "Album introuvable." });

      const requester = await AlbumService.getUser(req.userId);
      if (requester?.role !== "ADMIN" && existing.userId !== req.userId) {
        return res.status(403).json({ message: "Non autorisé." });
      }

      await AlbumService.delete(id);

      return res.status(200).json({ message: "Album supprimé." });
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: "Erreur lors de la suppression." });
    }
  },
};

export default AlbumController;
