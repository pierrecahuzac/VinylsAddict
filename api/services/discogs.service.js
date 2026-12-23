import axios from "axios";

const DISCOGS_BASE_URL = "https://api.discogs.com";
const USER_AGENT = process.env.DISCOGS_USER_AGENT || "VinylsAddictApp/1.0";
const TOKEN = process.env.DISCOGS_TOKEN;

const discogsClient = axios.create({
  baseURL: DISCOGS_BASE_URL,
  headers: {
    "User-Agent": USER_AGENT,
    ...(TOKEN ? { Authorization: `Discogs token=${TOKEN}` } : {}),
  },
});

const RELEASE_CACHE_TTL = 60 * 60 * 1000;
const RELEASE_CACHE_MAX_SIZE = 200;
const releaseCache = new Map();

// Prix (suggestions basées sur les ventes finalisées Discogs) : 24h si
// renseigné, 1h si vide (une suggestion peut apparaître plus tard).
const PRICE_CACHE_TTL = 24 * 60 * 60 * 1000;
const PRICE_CACHE_EMPTY_TTL = 60 * 60 * 1000;
const priceCache = new Map();

// Résolution d'un id Discogs via code-barres / requête : 24h.
const FIND_ID_CACHE_TTL = 24 * 60 * 60 * 1000;
const findIdCache = new Map();

const EDITION_COLORS = [
  "black", "white", "red", "blue", "green", "yellow", "orange", "purple",
  "pink", "gold", "silver", "grey", "gray", "brown", "clear", "transparent",
  "translucent", "opaque", "turquoise", "violet", "maroon", "beige", "cream",
  "ivory", "teal", "magenta", "lavender", "multicolor",
];

const GENERIC_FORMAT_WORDS = new Set([
  "vinyl", "lp", "album", "single", "ep", "maxi", "maxi-single", "stereo",
  "mono", "12\"", "10\"", "7\"", "33 ⅓ rpm", "45 rpm", "78 rpm",
]);

const buildEdition = (release) => {
  const vinylFormat =
    (release.formats || []).find((format) => /vinyl/i.test(format.name || "")) ||
    release.formats?.[0] ||
    {};
  const descriptions = vinylFormat.descriptions || [];
  const haystack = [vinylFormat.text, ...descriptions]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  const color = EDITION_COLORS.find((word) =>
    new RegExp(`\\b${word}\\b`).test(haystack),
  );
  const editionDetails = [vinylFormat.text, ...descriptions]
    .filter(Boolean)
    .filter((detail) => !GENERIC_FORMAT_WORDS.has(detail.toLowerCase()))
    .filter(
      (detail, index, list) =>
        list.findIndex((item) => item.toLowerCase() === detail.toLowerCase()) ===
        index,
    );

  const label = release.labels?.[0];

  return {
    id: release.id,
    color: color ? color.charAt(0).toUpperCase() + color.slice(1) : "",
    edition: editionDetails.join(" • "),
    year: release.year || "",
    country: release.country || "",
    label: label?.name || "",
    catno: label?.catno || "",
  };
};

export const DiscogsService = {
  search: async ({ query, type = "release", page = 1, per_page = 20, format }) => {
    try {
      const response = await discogsClient.get("/database/search", {
        params: {
          q: query,
          type,
          page,
          per_page,
          // Filtre Discogs ex. "Vinyl" — permet d'exclure CDs/cassettes des résultats
          ...(format ? { format } : {}),
        },
      });
      return response.data;
    } catch (error) {
      console.error("Discogs API Search Error:", error.response?.data || error.message);
      throw new Error("Erreur lors de la recherche sur Discogs.");
    }
  },

  getRelease: async (id) => {
    const key = String(id);
    const cached = releaseCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    try {
      const response = await discogsClient.get(`/releases/${key}`);
      releaseCache.set(key, {
        data: response.data,
        expiresAt: Date.now() + RELEASE_CACHE_TTL,
      });
      if (releaseCache.size > RELEASE_CACHE_MAX_SIZE) {
        releaseCache.delete(releaseCache.keys().next().value);
      }
      return response.data;
    } catch (error) {
      console.error("Discogs API Get Release Error:", error.response?.data || error.message);
      throw new Error("Erreur lors de la récupération de l'album sur Discogs.");
    }
  },

  getEditions: async (ids) => {
    const uniqueIds = [...new Set(ids.map(String))].slice(0, 10);
    const editions = [];

    for (let index = 0; index < uniqueIds.length; index += 3) {
      const batch = uniqueIds.slice(index, index + 3);
      const results = await Promise.all(
        batch.map(async (id) => {
          try {
            const release = await DiscogsService.getRelease(id);
            return buildEdition(release);
          } catch {
            return null;
          }
        }),
      );
      editions.push(...results.filter(Boolean));
    }

    return editions;
  },

  // Suggestions de prix Discogs : calculées par Discogs à partir des ventes
  // finalisées récentes (ni le prix d'annonce le plus bas, ni le plus cher).
  // Nécessite un token dont le compte a rempli ses paramètres vendeur.
  getPriceSuggestions: async (releaseId) => {
    const key = String(releaseId);
    const cached = priceCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    try {
      const response = await discogsClient.get(`/marketplace/price_suggestions/${key}`);
      const data = response.data || {};
      priceCache.set(key, {
        data,
        expiresAt: Date.now() + (Object.keys(data).length ? PRICE_CACHE_TTL : PRICE_CACHE_EMPTY_TTL),
      });
      return data;
    } catch (error) {
      console.error(
        "Discogs API Price Suggestions Error:",
        error.response?.data || error.message,
      );
      throw new Error("Erreur lors de la récupération des prix sur Discogs.");
    }
  },

  // Trouve l'id d'une release Discogs par code-barres (prioritaire, fiable)
  // ou par requête libre (titre + artiste, moins précis sur les pressions).
  findReleaseId: async ({ barcode, query }) => {
    const cacheKey = barcode ? `barcode:${barcode}` : `q:${query}`;
    const cached = findIdCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    try {
      const params = { type: "release", per_page: 1 };
      if (barcode) params.barcode = barcode;
      else params.q = query;
      const response = await discogsClient.get("/database/search", { params });
      const id = response.data?.results?.[0]?.id ?? null;
      findIdCache.set(cacheKey, { data: id, expiresAt: Date.now() + FIND_ID_CACHE_TTL });
      if (findIdCache.size > 200) {
        findIdCache.delete(findIdCache.keys().next().value);
      }
      return id;
    } catch (error) {
      console.error("Discogs API Find Release Error:", error.response?.data || error.message);
      return null;
    }
  },

  getImage: async (url) => {
    let parsedUrl;
    try {
      parsedUrl = new URL(url);
    } catch {
      throw new Error("URL d'image invalide.");
    }

    const isDiscogsHost =
      parsedUrl.hostname === "discogs.com" ||
      parsedUrl.hostname.endsWith(".discogs.com");
    if (!["https:", "http:"].includes(parsedUrl.protocol) || !isDiscogsHost) {
      throw new Error("URL d'image non autorisée.");
    }

    const response = await discogsClient.get(parsedUrl.toString(), {
      responseType: "arraybuffer",
    });

    return {
      data: response.data,
      contentType: response.headers["content-type"] || "image/jpeg",
    };
  },
};
