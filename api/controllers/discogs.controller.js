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

// ── Import de la collection Discogs ──

// Normalisation partagée (casse, accents, ponctuation).
const normalizeText = (value) =>
  String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

// Un item de collection est un vinyle si un de ses formats l'est —
// les coffrets « Box Set » / « All Media » (CD, DVD…) sont écartés.
const isVinylItem = (item) =>
  (item?.basic_information?.formats ?? []).some((format) =>
    /^(vinyl|lp|12"|10"|7")/i.test(String(format?.name ?? "")),
  );

// Mots de couleur (anglais — canonical en base, traduits à l'affichage),
// repris de la modale d'ajout pour rester cohérent.
const COLOR_WORDS = [
  "black", "white", "red", "blue", "green", "yellow", "orange", "purple",
  "pink", "gold", "silver", "grey", "gray", "brown", "clear", "transparent",
  "translucent", "opaque", "turquoise", "violet", "maroon", "beige", "cream",
];

const findVinylColor = (vinylFormat) => {
  const candidates = [vinylFormat?.text, ...(vinylFormat?.descriptions ?? [])]
    .filter((value) => Boolean(value))
    .map((value) => value.trim())
    .filter(Boolean);
  const hasColorWord = (value) => {
    const normalized = normalizeText(value);
    return COLOR_WORDS.some((word) =>
      new RegExp(`\\b${word}\\b`).test(normalized),
    );
  };
  const first = candidates[0];
  if (first && hasColorWord(first)) return first;
  return [...new Set(candidates.filter(hasColorWord))].join(", ");
};

// Format de l'app à partir du format Discogs (taille 12/10/7 + type
// lp/ep/single/maxi, pondéré — logique reprise de la modale).
const matchFormatId = (appFormats, vinylFormat) => {
  if (!appFormats.length) return null;
  const descriptions = vinylFormat?.descriptions ?? [];
  const haystack = normalizeText(
    [vinylFormat?.name, ...descriptions].filter(Boolean).join(" "),
  );
  const type = /\bmaxi\b/.test(haystack)
    ? "maxi"
    : /\bep\b/.test(haystack)
      ? "ep"
      : /\bsingle\b/.test(haystack)
        ? "single"
        : "lp";
  const sizeMatch = haystack.match(/\b(12|10|7)\b/);
  const size = sizeMatch
    ? sizeMatch[1]
    : type === "single"
      ? "7"
      : type === "ep"
        ? "10"
        : "12";
  const scored = appFormats
    .map((format) => {
      const name = normalizeText(format.name);
      let score = 0;
      if (name.split(" ").includes(size)) score += 4;
      if (name.includes(type)) score += 3;
      if (type === "lp" && !/(single|ep|maxi)/.test(name)) score += 1;
      return { id: format.id, score };
    })
    .sort((a, b) => b.score - a.score);
  if (scored[0]?.score > 0) return scored[0].id;
  return (
    appFormats.find((format) => normalizeText(format.name).includes("lp"))
      ?.id ?? appFormats[0].id
  );
};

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
      let suggestions;
      try {
        suggestions = await DiscogsService.getPriceSuggestions(discogsReleaseId);
      } catch (error) {
        // 429 : rien n'est mis en cache, on redemandera plus tard plutôt
        // que d'afficher « aucun prix » pendant 1 h.
        if (error?.name === "RateLimitedError") {
          return res.status(200).json({
            available: false,
            discogsId: discogsReleaseId,
            reason: "rate_limited",
          });
        }
        throw error;
      }
      const reference = pickSuggestionReference(suggestions, conditionKey);

      // 3) Dernier repli : prix le plus bas du marketplace. Ce sont des
      //    prix DEMANDÉS par les vendeurs (pas des ventes finalisées) —
      //    affichés comme tels. Couvre les releases sans suggestions.
      if (!reference) {
        const market = await DiscogsService.getMarketplaceStats(discogsReleaseId);
        const lowest = market?.lowest_price?.value;
        if (typeof lowest === "number" && lowest > 0) {
          const forSale = market.num_for_sale ?? 0;
          return res.status(200).json({
            available: true,
            discogsId: discogsReleaseId,
            source: "marketplace",
            currency: market.lowest_price.currency || "EUR",
            forSale,
            lowest: round2(lowest),
            reference: {
              condition: null,
              label: `${forSale} en vente`,
              value: round2(lowest),
            },
          });
        }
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
      // Positionné si un 429 coupe la boucle : le résultat est alors
      // partiel et ne doit PAS être mis en cache (on refera le calcul).
      let rateLimited = false;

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

        // Suggestions officielles. Sur 429 on arrête net : continuer ne
        // ferait que cumuler des rate-limits (chaque appel coûte 2 s de
        // créneau) — on renvoie ce qu'on a pu chiffrer.
        let suggestions;
        try {
          suggestions = await DiscogsService.getPriceSuggestions(releaseId);
        } catch (error) {
          if (error?.name === "RateLimitedError") {
            rateLimited = true;
            break;
          }
          throw error;
        }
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
        // true = calcul interrompu par la limite de débit Discogs : le
        // front peut relancer pour compléter.
        rateLimited,
      };

      // Partiel (rate-limited) : on ne mémorise pas, sinon le chiffre
      // faux resterait affiché 15 min.
      if (!rateLimited) {
        collectionValueCache.set(userId, {
          data,
          expiresAt: Date.now() + COLLECTION_VALUE_TTL,
        });
        if (collectionValueCache.size > 50) {
          collectionValueCache.delete(collectionValueCache.keys().next().value);
        }
      }

      return res.status(200).json(data);
    } catch (error) {
      console.error("Discogs Collection Value Error:", error.message);
      return res.status(500).json({ error: error.message });
    }
  },

  // Import de la collection Discogs du compte lié au token : vinyles
  // uniquement (CD / DVD / box sets écartés), dédup par discogsId puis
  // par titre+artiste (catalogue saisi à la main), crée Album + UserAlbum.
  // L'exemplaire arrive sans état ni prix — à compléter ensuite.
  importCollection: async (req, res) => {
    try {
      const userId = req.userId;
      const releases = await DiscogsService.getCollectionReleases();
      const vinyls = releases.filter(isVinylItem);
      const appFormats = await prisma.format.findMany({
        select: { id: true, name: true },
      });

      let created = 0;
      let linked = 0;
      let imported = 0;
      let alreadyIn = 0;

      for (const item of vinyls) {
        const info = item.basic_information ?? {};
        const discogsId = item.id ?? null;
        const title = String(info.title ?? "").trim();
        const artist = (info.artists ?? [])
          .map((entry) => entry?.name)
          .filter(Boolean)
          .join(", ");
        if (!title || !artist) continue;

        // 1) album déjà connu par son id Discogs
        let album = discogsId
          ? await prisma.album.findFirst({ where: { discogsId } })
          : null;

        // 2) sinon, même titre + artiste saisi à la main : on branche l'id
        if (!album) {
          album = await prisma.album.findFirst({
            where: {
              title: { equals: title, mode: "insensitive" },
              artist: { equals: artist, mode: "insensitive" },
            },
          });
          if (album) {
            if (!album.discogsId && discogsId) {
              await prisma.album.update({
                where: { id: album.id },
                data: { discogsId },
              });
            }
            linked += 1;
          }
        }

        // 3) sinon : nouvel album du catalogue
        if (!album) {
          const vinylFormat =
            (info.formats ?? []).find((format) =>
              isVinylItem({ basic_information: { formats: [format] } }),
            ) ?? info.formats?.[0];
          const formatId = matchFormatId(appFormats, vinylFormat);
          if (!formatId) continue;
          album = await prisma.album.create({
            data: {
              userId,
              title,
              artist,
              releaseDate: info.year ? Number(info.year) : null,
              coverUrl: info.cover_image || info.thumb || null,
              discogsId,
              color: findVinylColor(vinylFormat) || null,
              formatId,
            },
          });
          created += 1;
        }

        // 4) dédup de l'exemplaire dans la collection
        const existingUserAlbum = await prisma.userAlbum.findFirst({
          where: { userId, albumId: album.id },
        });
        if (existingUserAlbum) {
          alreadyIn += 1;
          continue;
        }
        await prisma.userAlbum.create({
          data: { userId, albumId: album.id },
        });
        imported += 1;
      }

      return res.status(200).json({
        total: releases.length,
        vinyls: vinyls.length,
        skipped: releases.length - vinyls.length,
        created,
        linked,
        imported,
        alreadyIn,
      });
    } catch (error) {
      console.error("Discogs Collection Import Error:", error.message);
      return res.status(500).json({ error: error.message });
    }
  },
};
