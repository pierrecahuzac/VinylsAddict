import axios from "axios";

const DISCOGS_BASE_URL = "https://api.discogs.com";
const USER_AGENT = process.env.DISCOGS_USER_AGENT || "VinylsAddictApp/1.0";
const TOKEN = process.env.DISCOGS_TOKEN;

// ── Limite de débit Discogs ──
// x-discogs-ratelimit = 60 requêtes/minute, quota partagé par TOUS les
// appels (recherche, fiche, suggestions…). On reserve un créneau toutes
// les 2 s (30/min) : 50 % de marge, pour que deux appels simultanés ne
// fassent pas déborder la fenêtre. Sans ça, « valeur de la collection »
// (82 requêtes d'affilée) déclenche un 429.
const MIN_API_INTERVAL_MS = 2000;

// File prioritaire : les appels « utilisateur » (recherche, fiche, prix)
// passent devant l'enrichissement d'arrière-plan (éditions des résultats
// de recherche). Sans ça, l'enrichissement réservait ses créneaux devant
// une nouvelle recherche, qui attendait jusqu'à ~25 s.
const apiSlotQueue = [];
let apiSlotSeq = 0;
let nextApiSlotAt = 0;
let apiSlotPumpScheduled = false;

const pumpApiSlotQueue = () => {
  apiSlotPumpScheduled = false;
  if (!apiSlotQueue.length) return;
  // Priorité d'abord (high = 2, low = 1), puis ancienneté.
  apiSlotQueue.sort(
    (a, b) => b.priority - a.priority || a.seq - b.seq,
  );
  const next = apiSlotQueue.shift();
  const now = Date.now();
  const slotAt = Math.max(now, nextApiSlotAt);
  nextApiSlotAt = slotAt + MIN_API_INTERVAL_MS;
  setTimeout(() => {
    next.resolve();
    pumpApiSlotQueue();
  }, Math.max(0, slotAt - now));
  apiSlotPumpScheduled = true;
};

const waitForApiSlot = (priority = 2) =>
  new Promise((resolve) => {
    apiSlotQueue.push({ resolve, priority, seq: apiSlotSeq++ });
    if (!apiSlotPumpScheduled) pumpApiSlotQueue();
  });

const discogsClient = axios.create({
  baseURL: DISCOGS_BASE_URL,
  headers: {
    "User-Agent": USER_AGENT,
    ...(TOKEN ? { Authorization: `Discogs token=${TOKEN}` } : {}),
  },
});

// Chaque requête sortante passe par le créneau (les réponses en cache,
// elles, ne passent pas par axios et restent instantanées).
discogsClient.interceptors.request.use(async (config) => {
  const priority = config.__discogsPriority ?? 2;
  delete config.__discogsPriority;
  await waitForApiSlot(priority);
  return config;
});

const RELEASE_CACHE_TTL = 60 * 60 * 1000;
const RELEASE_CACHE_MAX_SIZE = 200;
const releaseCache = new Map();

// Prix (suggestions basées sur les ventes finalisées Discogs) : 24h si
// renseigné, 1h si vide (une suggestion peut apparaître plus tard).
const PRICE_CACHE_TTL = 24 * 60 * 60 * 1000;
const PRICE_CACHE_EMPTY_TTL = 60 * 60 * 1000;
const priceCache = new Map();

// Statistiques marketplace (nb en vente + prix le plus bas) : mêmes TTL.
const marketStatsCache = new Map();

// 429 Discogs : distinct d'une erreur serveur — les contrôleurs dégradent
// en « indisponible pour l'instant » au lieu d'une 500, et repartent à
// zéro au prochain appel (rien n'est mis en cache).
export class RateLimitedError extends Error {
  constructor() {
    super("Limite de débit Discogs atteinte (429)");
    this.name = "RateLimitedError";
  }
}

// Résolution d'un id Discogs via code-barres / requête : 24h.
const FIND_ID_CACHE_TTL = 24 * 60 * 60 * 1000;
const findIdCache = new Map();

// Comparaison titre/artiste insensible à la casse, aux accents et à la
// ponctuation (« Kruder & Dorfmeister » = « Kruder Dorfmeister* »).
const normalizeForMatch = (value) =>
  String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const containsPhrase = (haystack, needle) =>
  Boolean(needle) &&
  (haystack === needle ||
    haystack.startsWith(`${needle} `) ||
    haystack.endsWith(` ${needle}`) ||
    haystack.includes(` ${needle} `));

// Un résultat de recherche n'est accepté que si le titre de l'album y
// figure (mot entier) — et l'artiste aussi. Refuse les homonymes : c'est
// ce qui faisait afficher le prix de The K&D Sessions™ sur « Inside ».
const releaseMatchesAlbum = (resultTitle, artist, title) => {
  const haystack = normalizeForMatch(resultTitle);
  const needleTitle = normalizeForMatch(title);
  if (!containsPhrase(haystack, needleTitle)) return false;
  if (!artist) return true;
  const needleArtist =
    normalizeForMatch(artist) === "various artists"
      ? "various"
      : normalizeForMatch(artist);
  return containsPhrase(haystack, needleArtist);
};

// Pas d'appel /oauth/identity : la collection à importer est celle dont
// l'URL/pseudo est fourni, jamais celle du compte lié au token (fuite).

// Bloc « Statistiques » de la page release (moyenne / fourchette des ventes
// finalisées affichées publiquement par Discogs). Rendu dans le HTML de
// www.discogs.com mais protégé par Cloudflare : seul un vrai navigateur
// obtient la page. 24h si trouvé, 1h si absent (ventes à venir).
const PAGE_STATS_CACHE_TTL = 24 * 60 * 60 * 1000;
const PAGE_STATS_EMPTY_TTL = 60 * 60 * 1000;
const pageStatsCache = new Map();

// Compteur et suspension du navigateur (voir coupe-circuit plus bas) :
// partagés entre toutes les pages, remis à zéro à chaque succès.
let pageStatsFailures = 0;
let pageStatsSuspensionStep = 0;
let pageStatsSuspendedUntil = 0;

// File d'attente : un seul navigateur à la fois (mémoire + politesse
// vis-à-vis de Discogs — quota partagé, on ne fait jamais 2 pages en parallèle).
let pageStatsQueue = Promise.resolve();

const parseFrenchPrice = (raw) =>
  Number(raw.replace(/[\s\u202f\u00a0]/g, "").replace(",", "."));

// Extrait le bloc Statistiques du texte rendu de la page release.
// Exemple : « Dernière vente: 26 août 2026 Faible: 29,00 € Le prix moyen:
// 39,74 € Élevée: 84,72 € ». Sans « prix moyen », il n'y a pas de vente.
const parseReleaseStats = (text) => {
  if (!text) return null;
  const value = "(\\d[\\d.,\\s\\u202f\\u00a0]*\\d|\\d)";
  const currency = "(€|\\$|£)";
  const average = text.match(
    new RegExp(`(?:Le )?prix moyen:\\s*${value}\\s*${currency}`, "i"),
  );
  if (!average) return null;
  const low = text.match(new RegExp(`Faible:\\s*${value}\\s*${currency}`, "i"));
  const high = text.match(new RegExp(`Élev[ée]e?:\\s*${value}\\s*${currency}`, "i"));
  const lastSold = text.match(
    /Dernière vente:\s*(.+?)(?=\s*(?:Faible|Le prix|Lowest|Highest)\s*:|\n)/i,
  );
  return {
    average: parseFrenchPrice(average[1]),
    currency:
      average[2] === "€" ? "EUR" : average[2] === "$" ? "USD" : "GBP",
    low: low ? parseFrenchPrice(low[1]) : null,
    high: high ? parseFrenchPrice(high[1]) : null,
    lastSold: lastSold ? lastSold[1].trim() : null,
  };
};

// Pages d'attente Cloudflare : le texte affiché dépend de la locale
// (« Just a moment... » en anglais, « Vérification de sécurité en cours »
// en français) — sans détection correcte, on sort de la boucle trop tôt.
const CHALLENGE_PAGE_RE =
  /Just a moment|Veuillez patienter|Vérification de sécurité|Ray ID|Performances et sécurité/i;

// Cloudflare : le challenge se résout en ~2-5 s quand il passe — au-delà
// de 10 s, l'IP est considérée bloquée (inutile d'attendre 25 s).
// Configurable pour les tests (DISCOGS_CHALLENGE_TIMEOUT_MS).
const PAGE_STATS_CHALLENGE_TIMEOUT =
  Number(process.env.DISCOGS_CHALLENGE_TIMEOUT_MS) || 10 * 1000;
// Coupe-circuit : 2 challenges bloqués de suite (cas des IP de datacenter)
// suspendent le navigateur — le repli API répond instantanément au lieu de
// faire perdre 10 s à chaque nouvel album.
const PAGE_STATS_FAIL_THRESHOLD = 2;
// Suspension croissante : Cloudflare bloque durablement certaines IP
// (datacenter, VPS). Recommencer toutes les 30 min coûte 2 × 10 s de
// latence pour rien — on étire à 2 h puis 6 h, et le premier succès
// remet tout à 30 min.
const PAGE_STATS_SUSPENSIONS_MS = [
  30 * 60 * 1000,
  2 * 60 * 60 * 1000,
  6 * 60 * 60 * 1000,
];

// Signale un IP bloquée par Cloudflare (≠ page sans ventes).
class ChallengeBlockedError extends Error {
  constructor() {
    super("Challenge Cloudflare non résolu (IP bloquée)");
    this.name = "ChallengeBlockedError";
  }
}

// Ouvre la page release dans un Chromium headless, laisse Cloudflare
// résoudre son challenge (~5s) puis lit le texte rendu.
const fetchReleaseStats = async (releaseId) => {
  const { chromium } = await import("playwright-core");
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      // Sans GPU, le challenge Cloudflare exige WebGL : sans ce flag,
      // Chromium tombe en software WebGL déprécié et Turnstile bloque
      // indéfiniment (« Vérification de sécurité en cours »).
      "--enable-unsafe-swiftshader",
    ],
  });
  try {
    const context = await browser.newContext({
      locale: "fr-FR",
      timezoneId: "Europe/Paris",
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    });
    const page = await context.newPage();
    const response = await page.goto(
      `https://www.discogs.com/fr/release/${releaseId}`,
      { waitUntil: "domcontentloaded", timeout: 30000 },
    );
    if (response && response.status() === 404) return null;

    const deadline = Date.now() + PAGE_STATS_CHALLENGE_TIMEOUT;
    let text = "";
    for (;;) {
      text = await page
        .evaluate(() => document.body?.innerText || "")
        .catch(() => "");
      if (text && !CHALLENGE_PAGE_RE.test(text)) break;
      if (Date.now() > deadline) {
        if (CHALLENGE_PAGE_RE.test(text)) throw new ChallengeBlockedError();
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    return parseReleaseStats(text);
  } finally {
    await browser.close().catch(() => {});
  }
};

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

// Discogs `released` : "1995-06-13", "1995-06", "1995" ou "".
// Parsing tolérant : un composant invalide (mois 13, 31 février…)
// est abandonné plutôt que de polluer la fiche.
export const parseReleasedDate = (released) => {
  const match = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(String(released || "").trim());
  if (!match) return { year: null, month: null, day: null };
  const year = Number(match[1]);
  let month = match[2] ? Number(match[2]) : null;
  let day = match[3] ? Number(match[3]) : null;
  if (month !== null && (month < 1 || month > 12)) {
    month = null;
    day = null;
  }
  if (day !== null && month !== null) {
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    if (day < 1 || day > daysInMonth) day = null;
  }
  return { year, month, day };
};

export const buildEdition = (release) => {
  const vinylFormat =
    (release.formats || []).find((format) => /vinyl/i.test(format.name || "")) ||
    release.formats?.[0] ||
    {};
  const descriptions = vinylFormat.descriptions || [];
  // La couleur est parfois dans les notes plutôt que dans le format
  // (« Black vinyl edition », « First pressing. Blue vinyl… »).
  const haystack = [vinylFormat.text, ...descriptions, release.notes]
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
  const parsedDate = parseReleasedDate(release.released);

  return {
    id: release.id,
    color: color ? color.charAt(0).toUpperCase() + color.slice(1) : "",
    edition: editionDetails.join(" • "),
    year: release.year || "",
    released: release.released || "",
    releaseMonth: parsedDate.month,
    releaseDay: parsedDate.day,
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

  // `priority` : 2 = appel utilisateur (fiche, prix), 1 = arrière-plan
  // (enrichissement des résultats de recherche via getEditions).
  getRelease: async (id, { priority = 2 } = {}) => {
    const key = String(id);
    const cached = releaseCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    try {
      const response = await discogsClient.get(`/releases/${key}`, {
        __discogsPriority: priority,
      });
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

  // Bio Discogs d'un artiste (recherche type=artist puis /artists/:id).
  // Best-effort : retourne null en cas d'échec/absence.
  getArtistBio: async (name) => {
    try {
      const search = await discogsClient.get("/database/search", {
        __discogsPriority: 2,
        params: { q: name, type: "artist", per_page: 5 },
      });
      const results = search.data?.results || [];
      const exact = results.find((r) => (r.title || "").toLowerCase() === String(name).toLowerCase()) || results[0];
      if (!exact?.id) return null;
      const resp = await discogsClient.get(`/artists/${exact.id}`, { __discogsPriority: 2 });
      const raw = (resp.data?.profile || resp.data?.bio || "").trim();
      // Discogs utilise du BBCode ([b], [a=…]…) : on garde le texte nu.
      const bio = raw
        .replace(/\[(\/?)(b|i|u|a(?:=[^\]]*)?)\]/gi, "")
        .replace(/\[url(?:=[^\]]*)?\]/gi, "")
        .replace(/\[\/?url\]/gi, "")
        .trim();
      return bio || null;
    } catch {
      return null;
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
            const release = await DiscogsService.getRelease(id, { priority: 1 });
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
      const status = error.response?.status;
      console.error(
        "Discogs API Price Suggestions Error:",
        error.response?.data || error.message,
      );
      // 429 = limite de débit : transitoire. On renvoie null (≠ {} qui
      // signifie « vraiment aucune suggestion ») et surtout on ne met PAS
      // en cache — sinon l'album affiche « aucun prix » pendant 1 h alors
      // que le prix existe. C'est le bug de « One (Always Hardcore) ».
      if (status === 429) {
        throw new RateLimitedError();
      }
      // 4xx = donnée côté compte (ex. paramètres vendeur non remplis) :
      // on dégrade en "aucune suggestion" (UI masquée) plutôt qu'une 500.
      if (status >= 400 && status < 500) {
        priceCache.set(key, {
          data: {},
          expiresAt: Date.now() + PRICE_CACHE_EMPTY_TTL,
        });
        return {};
      }
      throw new Error("Erreur lors de la récupération des prix sur Discogs.");
    }
  },

  // Statistiques marketplace d'une release : nombre d'exemplaires en
  // vente et prix le plus bas (« à partir de X € »). Source gratuite et
  // non bloquée — sert de dernier repli quand il n'y a ni vente
  // finalisée ni suggestion.
  getMarketplaceStats: async (releaseId) => {
    const key = String(releaseId);
    const cached = marketStatsCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
    try {
      const response = await discogsClient.get(`/marketplace/stats/${key}`, {
        params: { curr_abbr: "EUR" },
      });
      const data = response.data || {};
      marketStatsCache.set(key, {
        data,
        expiresAt: Date.now() + PRICE_CACHE_TTL,
      });
      return data;
    } catch (error) {
      const status = error.response?.status;
      // 429 : jamais mis en cache (transitoire).
      if (status === 429) throw new RateLimitedError();
      if (status >= 400 && status < 500) {
        marketStatsCache.set(key, {
          data: {},
          expiresAt: Date.now() + PRICE_CACHE_EMPTY_TTL,
        });
        return {};
      }
      throw new Error("Erreur lors de la récupération des statistiques marketplace.");
    }
  },

  // Trouve l'id d'une release Discogs par code-barres (prioritaire, fiable)
  // ou par requête libre (titre + artiste) — auquel cas le résultat doit
  // réellement correspondre à l'album : sans ça, un homonyme bien classé
  // (« Inside » résolu sur The K&D Sessions™) volerait le prix d'un autre
  // album et serait mémorisé en base.
  findReleaseId: async ({ barcode, query, title, artist }) => {
    const cacheKey = barcode ? `barcode:${barcode}` : `q:${query}`;
    const cached = findIdCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    try {
      const params = barcode
        ? { type: "release", per_page: 1, barcode }
        : { type: "release", per_page: 10, q: query };
      const response = await discogsClient.get("/database/search", { params });
      const results = response.data?.results ?? [];
      const id = barcode
        ? (results[0]?.id ?? null)
        : title
          ? (results.find((r) => releaseMatchesAlbum(r.title, artist, title))?.id ?? null)
          : (results[0]?.id ?? null);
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

  // Statistiques de la page release : prix moyen des ventes finalisées
  // (le chiffre affiché publiquement sur la fiche Discogs), fourchette
  // basse/haute et dernière vente. Navigateur requis (Cloudflare),
  // sérialisé, résultat caché 24h — une seule page visitée par vinyle.
  getPageStats: async (releaseId) => {
    const key = String(releaseId);
    const cached = pageStatsCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    // Coupe-circuit actif (IP bloquée) : on ne gaspille pas de temps
    // navigateur — le repli suggestions prend le relais.
    if (Date.now() < pageStatsSuspendedUntil) {
      return null;
    }

    const task = pageStatsQueue.then(async () => {
      try {
        const data = await fetchReleaseStats(releaseId);
        pageStatsFailures = 0;
        pageStatsSuspensionStep = 0;
        return data;
      } catch (error) {
        if (error instanceof ChallengeBlockedError) {
          pageStatsFailures += 1;
          if (pageStatsFailures >= PAGE_STATS_FAIL_THRESHOLD) {
            const duration =
              PAGE_STATS_SUSPENSIONS_MS[
                Math.min(
                  pageStatsSuspensionStep,
                  PAGE_STATS_SUSPENSIONS_MS.length - 1,
                )
              ];
            pageStatsSuspensionStep += 1;
            pageStatsSuspendedUntil = Date.now() + duration;
            console.error(
              `Discogs Page Stats: challenge bloqué — navigateur suspendu ${Math.round(duration / 60000)} min (repli API actif).`,
            );
          }
        }
        console.error("Discogs Page Stats Error:", error.message);
        return null;
      }
    });
    pageStatsQueue = task.catch(() => {});
    const data = await task;

    pageStatsCache.set(key, {
      data,
      expiresAt: Date.now() + (data ? PAGE_STATS_CACHE_TTL : PAGE_STATS_EMPTY_TTL),
    });
    if (pageStatsCache.size > 100) {
      pageStatsCache.delete(pageStatsCache.keys().next().value);
    }
    return data;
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
