import { DiscogsService } from "../services/discogs.service.js";
import { AlbumService } from "../services/album.service.js";
import prisma from "../database/prismaClient.js";

// États (nameEN des conditions) → clés de suggestions Discogs.
const DISCOGS_CONDITION_KEYS = {
  mint: "Mint (M)",
  "near mint": "Near Mint (NM or M-)",
  "very good plus": "Very Good Plus (VG+)",
  "very good": "Very Good (VG)",
  "good plus": "Good Plus (G+)",
  good: "Good (G)",
  fair: "Fair (F)",
  poor: "Poor (P)",
};

// Sélection de la suggestion de référence : l'état de l'exemplaire, sinon
// VG+ (état le plus courant des ventes), sinon la première disponible.
// Partagé entre getPrice et getCollectionValue.
const pickSuggestionReference = (suggestions, conditionKey) => {
  const keys = Object.keys(suggestions);
  if (!keys.length) return null;
  const preferredKey =
    (conditionKey && DISCOGS_CONDITION_KEYS[conditionKey]) || "Very Good Plus (VG+)";
  const key = keys.includes(preferredKey)
    ? preferredKey
    : keys.includes("Very Good Plus (VG+)")
      ? "Very Good Plus (VG+)"
      : keys[0];
  return { key, suggestion: suggestions[key] };
};

// Valeur de marché de la collection : agrégat des suggestions officielles
// (une par exemplaire, selon son état) — sans navigateur, donc jamais
// bloqué par Cloudflare. Résumé caché 15 min par utilisateur ; les prix
// unitaires sont déjà cachés 24 h côté service.
const COLLECTION_VALUE_TTL = 15 * 60 * 1000;
const collectionValueCache = new Map();

const round2 = (value) => Math.round(value * 100) / 100;

export const DiscogsController = {
  search: async (req, res) => {
    try {
      const { q, type, format } = req.query;
      if (!q) {
        return res.status(400).json({ message: "Le paramètre de recherche 'q' est requis." });
      }
      // Pagination : Discogs accepte max 100 par page ; page ≥ 1.
      const page = Math.max(1, Number.parseInt(String(req.query.page), 10) || 1);
      const per_page = Math.min(100, Math.max(1, Number.parseInt(String(req.query.per_page), 10) || 20));
      const data = await DiscogsService.search({ query: q, type, page, per_page, format });
      return res.status(200).json(data);
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },

  getRelease: async (req, res) => {
    try {
      const { id } = req.params;
      if (!id) {
        return res.status(400).json({ message: "L'identifiant de la release est requis." });
      }
      const data = await DiscogsService.getRelease(id);
      return res.status(200).json(data);
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },

  getImage: async (req, res) => {
    try {
      const { url } = req.query;
      if (!url) {
        return res.status(400).json({ message: "Le paramètre 'url' est requis." });
      }
      const { data, contentType } = await DiscogsService.getImage(url);
      res.set("Content-Type", contentType);
      res.set("Cache-Control", "public, max-age=86400");
      return res.status(200).send(Buffer.from(data));
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },

  getEditions: async (req, res) => {
    try {
      const { ids } = req.query;
      if (!ids) {
        return res.status(400).json({ message: "Le paramètre 'ids' est requis." });
      }
      const editionIds = String(ids)
        .split(",")
        .map((id) => id.trim())
        .filter((id) => /^\d+$/.test(id));
      if (!editionIds.length) {
        return res.status(400).json({ message: "Aucun identifiant valide fourni." });
      }
      const editions = await DiscogsService.getEditions(editionIds);
      return res.status(200).json({ editions });
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },

  // Prix estimé d'un vinyle, par ordre de priorité :
  // 1) le « prix moyen » du bloc Statistiques de la page release Discogs
  //    (moyenne des ventes finalisées affichée publiquement, ex. 39,74 €),
  // 2) sinon les suggestions officielles (paramètres vendeur remplis).
  // Soit via releaseId direct, soit via albumId (UserAlbum ou Album) avec
  // résolution automatique de l'id Discogs (code-barres prioritaire, puis
  // titre + artiste), mémorisée en base.
  getPrice: async (req, res) => {
    try {
      const { releaseId, albumId } = req.query;
      if (!releaseId && !albumId) {
        return res.status(400).json({ message: "Le paramètre 'releaseId' ou 'albumId' est requis." });
      }

      let discogsReleaseId = null;
      let conditionKey = null;

      if (albumId) {
        const userAlbum = await AlbumService.getUserAlbumForPrice(String(albumId));
        const album = userAlbum?.album || (await AlbumService.getById(String(albumId)));
        if (!album) {
          return res.status(404).json({ message: "Album introuvable." });
        }
        discogsReleaseId = album.discogsId;
        // Album pas encore sorti (année future) : aucun marché Discogs —
        // on ne résout rien pour éviter un faux match sur un homonyme.
        const unreleased = Number(album.releaseDate) > new Date().getFullYear();
        if (!discogsReleaseId && !unreleased && album.barCode) {
          discogsReleaseId = await DiscogsService.findReleaseId({ barcode: String(album.barCode) });
        }
        if (!discogsReleaseId && !unreleased && album.title && album.artist) {
          discogsReleaseId = await DiscogsService.findReleaseId({
            query: `${album.artist} ${album.title}`,
            title: album.title,
            artist: album.artist,
          });
        }
        if (discogsReleaseId && !album.discogsId) {
          await AlbumService.setDiscogsId(album.id, discogsReleaseId);
        }
        conditionKey = userAlbum?.condition?.nameEN || null;
      } else {
        discogsReleaseId = Number.parseInt(String(releaseId), 10);
        if (Number.isNaN(discogsReleaseId) || discogsReleaseId <= 0) {
          return res.status(400).json({ message: "Le paramètre 'releaseId' doit être un entier positif." });
        }
      }

      if (!discogsReleaseId) {
        return res.status(200).json({ available: false, reason: "no_release" });
      }

      // 1) Source principale : le bloc « Statistiques » de la page release
      //    Discogs — le prix moyen des ventes finalisées affiché publiquement
      //    (ex. Clayman : 39,74 €), avec la fourchette et la dernière vente.
      const stats = await DiscogsService.getPageStats(discogsReleaseId);
      if (stats && typeof stats.average === "number") {
        return res.status(200).json({
          available: true,
          discogsId: discogsReleaseId,
          source: "release_page",
          currency: stats.currency || "EUR",
          average: stats.average,
          low: stats.low ?? null,
          high: stats.high ?? null,
          lastSold: stats.lastSold || null,
          reference: {
            condition: conditionKey || null,
            label: "Prix moyen des ventes",
            value: stats.average,
          },
        });
      }

      // 2) Repli : suggestions officielles (paramètres vendeur remplis).
      const suggestions = await DiscogsService.getPriceSuggestions(discogsReleaseId);
      const reference = pickSuggestionReference(suggestions, conditionKey);
      if (!reference) {
        return res.status(200).json({
          available: false,
          discogsId: discogsReleaseId,
          reason: "no_suggestions",
        });
      }

      // Référence : l'état de l'exemplaire, sinon VG+ (état le plus courant
      // des ventes), sinon la première suggestion disponible.
      return res.status(200).json({
        available: true,
        discogsId: discogsReleaseId,
        source: "price_suggestions",
        currency: reference.suggestion?.currency || "EUR",
        suggestions,
        reference: {
          condition: conditionKey || "very good plus",
          label: reference.key,
          value: reference.suggestion?.value ?? null,
        },
      });
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },

  // Estimation de la valeur de marché de la collection : total, moyenne,
  // vinyle le moins cher et le plus cher — suggestions officielles par
  // exemplaire (état réel), sans navigateur.
  getCollectionValue: async (req, res) => {
    try {
      const userId = req.userId;
      const cached = collectionValueCache.get(userId);
      if (cached && cached.expiresAt > Date.now()) {
        return res.status(200).json(cached.data);
      }

      const userAlbums = await prisma.userAlbum.findMany({
        where: { userId },
        include: { album: true, condition: true },
      });

      let total = 0;
      let priced = 0;
      let min = null;
      let max = null;

      for (const userAlbum of userAlbums) {
        const album = userAlbum.album;
        if (!album) continue;

        // Résolution de l'id Discogs (code-barres puis titre/artiste),
        // persistée : le prochain appel de prix part directement. Album
        // pas encore sorti : aucune résolution (pas de faux match).
        const unreleased = Number(album.releaseDate) > new Date().getFullYear();
        let releaseId = album.discogsId;
        if (!releaseId && !unreleased && album.barCode) {
          releaseId = await DiscogsService.findReleaseId({
            barcode: String(album.barCode),
          });
        }
        if (!releaseId && !unreleased && album.title && album.artist) {
          releaseId = await DiscogsService.findReleaseId({
            query: `${album.artist} ${album.title}`,
            title: album.title,
            artist: album.artist,
          });
        }
        if (!releaseId) continue;
        if (!album.discogsId) {
          await AlbumService.setDiscogsId(album.id, releaseId);
        }

        const suggestions = await DiscogsService.getPriceSuggestions(releaseId);
        const reference = pickSuggestionReference(
          suggestions,
          userAlbum.condition?.nameEN,
        );
        const value = reference?.suggestion?.value;
        if (typeof value !== "number") continue;

        total += value;
        priced += 1;
        const entry = { value: round2(value), title: album.title, artist: album.artist };
        if (!min || entry.value < min.value) min = entry;
        if (!max || entry.value > max.value) max = entry;
      }

      const data = {
        count: userAlbums.length,
        priced,
        currency: "EUR",
        total: round2(total),
        average: priced ? round2(total / priced) : 0,
        min,
        max,
      };

      collectionValueCache.set(userId, {
        data,
        expiresAt: Date.now() + COLLECTION_VALUE_TTL,
      });
      if (collectionValueCache.size > 50) {
        collectionValueCache.delete(collectionValueCache.keys().next().value);
      }

      return res.status(200).json(data);
    } catch (error) {
      console.error("Discogs Collection Value Error:", error.message);
      return res.status(500).json({ error: error.message });
    }
  },
};
