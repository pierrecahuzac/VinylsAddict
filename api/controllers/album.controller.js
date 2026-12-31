import { AlbumService } from "../services/album.service.js";

// Date de sortie précise (releaseMonth / releaseDay, en plus de l'année) :
// mêmes règles que les autres champs éditables — absent = inchangé,
// vide/null = effacé — plus une cohérence vérifiée sur le résultat final.
const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const isLeapYear = (year) => year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);

// undefined = champ absent du corps, null = à effacer, sinon entier validé.
const parseReleasePart = (value, field, min, max) => {
  if (value === undefined) return { value: undefined };
  if (value === null || value === "") return { value: null };
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    return { invalid: `${field} doit être un entier entre ${min} et ${max}.` };
  }
  return { value: parsed };
};

// Cohérence d'une date complète (année / mois / jour, null = inconnu).
const releaseDateError = ({ year, month, day }) => {
  if (month != null && year == null) return "Le mois de sortie nécessite une année.";
  if (day != null && month == null) return "Le jour de sortie nécessite un mois.";
  if (month != null && day != null) {
    const maxDay = month === 2 && isLeapYear(year) ? 29 : DAYS_IN_MONTH[month - 1];
    if (day > maxDay) return "Jour invalide pour ce mois.";
  }
  return null;
};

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
  // Bio courte d'un artiste (?name=) : base, sinon Discogs (paresseux).
  getArtistBio: async (req, res) => {
    try {
      const name = String(req.query.name || "").trim();
      if (!name) return res.status(400).json({ message: "name est requis." });
      const bio = await AlbumService.getArtistBio(name);
      return res.status(200).json({ name, bio: bio || null });
    } catch (error) {
      return res.status(200).json({ name: req.query.name || "", bio: null });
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
        releaseMonth,
        releaseDay,
        genreId,
        styleId,
        styleIds,
        // Noms de styles bruts chez Discogs : le service crée en base ceux
        // qui n'existent pas encore dans notre taxonomie (elle grandit
        // au fil des ajouts, plus de styles introuvables à matcher).
        discogsStyleNames,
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
      // Mois / jour de sortie (optionnels) : plages + cohérence avec l'année.
      const parsedReleaseMonth = parseReleasePart(releaseMonth, "releaseMonth", 1, 12);
      if (parsedReleaseMonth.invalid) {
        return res.status(400).json({ message: parsedReleaseMonth.invalid });
      }
      const parsedReleaseDay = parseReleasePart(releaseDay, "releaseDay", 1, 31);
      if (parsedReleaseDay.invalid) {
        return res.status(400).json({ message: parsedReleaseDay.invalid });
      }
      const createDateError = releaseDateError({
        year: parsedYear,
        month: parsedReleaseMonth.value ?? null,
        day: parsedReleaseDay.value ?? null,
      });
      if (createDateError) {
        return res.status(400).json({ message: createDateError });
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
        parsedReleaseMonth: parsedReleaseMonth.value ?? null,
        parsedReleaseDay: parsedReleaseDay.value ?? null,
        parsedDiskNumber,
        parsedTrackCount,
        parsedPrice,
        genreId,
        styleId,
        // Plusieurs styles (ex. Discogs « Post-Metal » + « Progressive
        // Metal ») : tableau prioritaire sur styleId s'il est fourni.
        styleIds: Array.isArray(styleIds)
          ? styleIds.filter((s) => typeof s === "string" && s)
          : undefined,
        discogsStyleNames: Array.isArray(discogsStyleNames)
          ? discogsStyleNames
              .filter((s) => typeof s === "string" && s.trim())
              .map((s) => s.trim().toLowerCase().slice(0, 80))
          : undefined,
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
      const {
        title,
        artist,
        year,
        releaseMonth,
        releaseDay,
        color,
        coverUrl,
        editionSize,
        // Fiche catalogue : champs techniques éditables depuis la modale
        // « Modifier la fiche » (et le dashboard admin).
        barCode,
        trackCount,
        diskNumber,
        formatId,
        vinylVariantId,
        genreId,
        styleId,
        styleIds,
      } = req.body;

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

      // Compteurs : absent = inchangé, vide/NULL = effacé, sinon entier ≥ 0.
      const parseCount = (value, field) => {
        if (value === undefined) return undefined;
        if (value === null || value === "") return null;
        const parsed = Number(value);
        if (!Number.isInteger(parsed) || parsed < 0) {
          return { invalid: `${field} doit être un entier positif.` };
        }
        return parsed;
      };

      const trackCountValue = parseCount(trackCount, "trackCount");
      if (trackCountValue && typeof trackCountValue === "object") {
        return res.status(400).json({ message: trackCountValue.invalid });
      }
      const diskNumberValue = parseCount(diskNumber, "diskNumber");
      if (diskNumberValue && typeof diskNumberValue === "object") {
        return res.status(400).json({ message: diskNumberValue.invalid });
      }

      // Le format est obligatoire en base : on accepte le changement, mais
      // pas la suppression.
      if (formatId !== undefined && !formatId) {
        return res.status(400).json({ message: "formatId est requis." });
      }

      // Date de sortie précise : absent = inchangé, vide/null = effacé.
      // La cohérence est vérifiée sur le résultat final (valeurs actuelles
      // incluses quand un champ est absent) ; effacer l'année emporte
      // le mois et le jour.
      const releaseMonthValue = parseReleasePart(releaseMonth, "releaseMonth", 1, 12);
      if (releaseMonthValue.invalid) {
        return res.status(400).json({ message: releaseMonthValue.invalid });
      }
      const releaseDayValue = parseReleasePart(releaseDay, "releaseDay", 1, 31);
      if (releaseDayValue.invalid) {
        return res.status(400).json({ message: releaseDayValue.invalid });
      }
      if (year !== undefined && year && Number.isNaN(Number(year))) {
        return res.status(400).json({ message: "year doit être numérique." });
      }
      const yearCleared = year !== undefined && !year;
      if (
        yearCleared &&
        ((releaseMonthValue.value !== undefined && releaseMonthValue.value !== null) ||
          (releaseDayValue.value !== undefined && releaseDayValue.value !== null))
      ) {
        return res.status(400).json({ message: "Le mois et le jour de sortie nécessitent une année." });
      }
      const nextYear =
        year === undefined ? existing.releaseDate ?? null : year ? parseInt(year, 10) : null;
      let nextMonth =
        releaseMonthValue.value === undefined ? existing.releaseMonth ?? null : releaseMonthValue.value;
      let nextDay =
        releaseDayValue.value === undefined ? existing.releaseDay ?? null : releaseDayValue.value;
      if (yearCleared) {
        nextMonth = null;
        nextDay = null;
      }
      const updateDateError = releaseDateError({ year: nextYear, month: nextMonth, day: nextDay });
      if (updateDateError) {
        return res.status(400).json({ message: updateDateError });
      }

      const data = {
        title,
        artist,
        // Année absente du corps = inchangée (permet une mise à jour ciblée).
        releaseDate: year === undefined ? undefined : year ? parseInt(year) : null,
        ...(releaseMonthValue.value !== undefined || yearCleared ? { releaseMonth: nextMonth } : {}),
        ...(releaseDayValue.value !== undefined || yearCleared ? { releaseDay: nextDay } : {}),
        color,
        coverUrl,
        editionSize: editionSize === undefined ? undefined : parsedEditionSize,
        ...(barCode !== undefined
          ? { barCode: barCode == null ? null : String(barCode).trim() || null }
          : {}),
        ...(trackCountValue !== undefined ? { trackCount: trackCountValue } : {}),
        ...(diskNumberValue !== undefined ? { diskNumber: diskNumberValue } : {}),
        ...(formatId !== undefined ? { format: { connect: { id: formatId } } } : {}),
        ...(vinylVariantId !== undefined
          ? vinylVariantId
            ? { vinylVariant: { connect: { id: vinylVariantId } } }
            : { vinylVariant: { disconnect: true } }
          : {}),
        // Relations many-to-many : on remplace la valeur courante.
        ...(genreId !== undefined
          ? { genres: { set: genreId ? [{ id: genreId }] : [] } }
          : {}),
        // styleIds (plusieurs styles) prioritaire ; sinon styleId historique.
        ...(Array.isArray(styleIds)
          ? {
              styles: {
                set: styleIds
                  .filter((s) => typeof s === "string" && s)
                  .map((id) => ({ id })),
              },
            }
          : styleId !== undefined
            ? { styles: { set: styleId ? [{ id: styleId }] : [] } }
            : {}),
      };

      const album = await AlbumService.update(id, data);

      return res.status(200).json({ message: "Album mis à jour.", album });
    } catch (error) {
      // Id de format / variante / genre / style inexistant.
      if (error?.code === "P2003" || error?.code === "P2025") {
        return res
          .status(400)
          .json({ message: "Référence introuvable (format, variante, genre ou style)." });
      }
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
