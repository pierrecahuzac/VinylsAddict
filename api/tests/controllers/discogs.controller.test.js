import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DiscogsController } from '../../controllers/discogs.controller.js';
import { DiscogsService } from '../../services/discogs.service.js';
import { AlbumService } from '../../services/album.service.js';

vi.mock('../../services/discogs.service.js', () => ({
  DiscogsService: {
    search: vi.fn(),
    getRelease: vi.fn(),
    getEditions: vi.fn(),
    getImage: vi.fn(),
    getPriceSuggestions: vi.fn(),
    findReleaseId: vi.fn(),
    getPageStats: vi.fn(),
    getMarketplaceStats: vi.fn(),
    getCollectionReleases: vi.fn(),
  },
}));

vi.mock('../../services/album.service.js', () => ({
  AlbumService: {
    getById: vi.fn(),
    getUserAlbumForPrice: vi.fn(),
    setDiscogsId: vi.fn(),
  },
}));

vi.mock('../../database/prismaClient.js', () => ({
  default: {
    userAlbum: { findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn(), updateMany: vi.fn() },
    album: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    format: { findMany: vi.fn() },
  },
}));

import prisma from '../../database/prismaClient.js';

describe('DiscogsController', () => {
  let req, res;

  beforeEach(() => {
    req = { query: {}, params: {}, body: {} };
    res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    vi.clearAllMocks();
  });

  it('search retourne 400 si q est manquant', async () => {
    await DiscogsController.search(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: "Le paramètre de recherche 'q' est requis." });
  });

  it('search appelle le service et retourne les résultats', async () => {
    req.query = { q: 'Daft Punk' };
    DiscogsService.search.mockResolvedValue({ results: [] });

    await DiscogsController.search(req, res);
    expect(DiscogsService.search).toHaveBeenCalledWith({ query: 'Daft Punk', type: undefined, page: 1, per_page: 20, format: undefined });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ results: [] });
  });

  it('search transmet le filtre format et la pagination demandés', async () => {
    req.query = { q: 'Discovery', type: 'release', page: '3', per_page: '50', format: 'Vinyl' };
    DiscogsService.search.mockResolvedValue({ results: [], pagination: { page: 3, per_page: 50, pages: 4, items: 160 } });

    await DiscogsController.search(req, res);
    expect(DiscogsService.search).toHaveBeenCalledWith({ query: 'Discovery', type: 'release', page: 3, per_page: 50, format: 'Vinyl' });
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('search borne la pagination (page ≥ 1, per_page ≤ 100)', async () => {
    req.query = { q: 'x', page: '-7', per_page: '9999' };
    DiscogsService.search.mockResolvedValue({ results: [] });

    await DiscogsController.search(req, res);
    expect(DiscogsService.search).toHaveBeenCalledWith({ query: 'x', type: undefined, page: 1, per_page: 100, format: undefined });
  });

  it('getRelease retourne 400 si id est manquant', async () => {
    await DiscogsController.getRelease(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: "L'identifiant de la release est requis." });
  });

  it('getRelease appelle le service et retourne la release', async () => {
    req.params = { id: '123' };
    DiscogsService.getRelease.mockResolvedValue({ id: 123, title: 'Album' });

    await DiscogsController.getRelease(req, res);
    expect(DiscogsService.getRelease).toHaveBeenCalledWith('123');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ id: 123, title: 'Album' });
  });

  it('getEditions retourne 400 si ids est manquant', async () => {
    await DiscogsController.getEditions(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: "Le paramètre 'ids' est requis." });
  });

  it('getEditions ignore les identifiants invalides et retourne les éditions', async () => {
    req.query = { ids: '123,abc,456' };
    DiscogsService.getEditions.mockResolvedValue([{ id: 123, color: 'Blue' }]);

    await DiscogsController.getEditions(req, res);
    expect(DiscogsService.getEditions).toHaveBeenCalledWith(['123', '456']);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ editions: [{ id: 123, color: 'Blue' }] });
  });

  // ── getPrice (prix estimé basé sur les ventes finalisées) ──

  it('getPrice retourne 400 sans releaseId ni albumId', async () => {
    await DiscogsController.getPrice(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('getPrice retourne 400 si releaseId invalide', async () => {
    req.query = { releaseId: 'abc' };
    await DiscogsController.getPrice(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('getPrice retourne 404 si albumId inconnu', async () => {
    req.query = { albumId: 'inconnu' };
    AlbumService.getUserAlbumForPrice.mockResolvedValue(null);
    AlbumService.getById.mockResolvedValue(null);

    await DiscogsController.getPrice(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('getPrice normalise les suggestions et référence VG+ avec releaseId', async () => {
    req.query = { releaseId: '456' };
    DiscogsService.getPriceSuggestions.mockResolvedValue({
      'Very Good Plus (VG+)': { currency: 'EUR', value: 9.8 },
      'Mint (M)': { currency: 'EUR', value: 14.3 },
    });

    await DiscogsController.getPrice(req, res);
    expect(DiscogsService.getPriceSuggestions).toHaveBeenCalledWith(456);
    expect(res.status).toHaveBeenCalledWith(200);
    const body = res.json.mock.calls[0][0];
    expect(body.available).toBe(true);
    expect(body.currency).toBe('EUR');
    expect(body.reference).toEqual({ condition: 'very good plus', label: 'Very Good Plus (VG+)', value: 9.8 });
    expect(body.suggestions['Mint (M)'].value).toBe(14.3);
  });

  it('getPrice retourne available:false si aucune suggestion', async () => {
    req.query = { releaseId: '456' };
    DiscogsService.getPriceSuggestions.mockResolvedValue({});
    DiscogsService.getMarketplaceStats.mockResolvedValue({});

    await DiscogsController.getPrice(req, res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ available: false, discogsId: 456, reason: 'no_suggestions' });
  });

  it('getPrice signale rate_limited sur un 429 (sans toucher au marketplace)', async () => {
    req.query = { releaseId: '456' };
    const err = new Error('limite de débit');
    err.name = 'RateLimitedError';
    DiscogsService.getPriceSuggestions.mockRejectedValue(err);

    await DiscogsController.getPrice(req, res);

    // 200 et non 500 : l'UI affiche « indisponible » au lieu d'une erreur.
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      available: false,
      discogsId: 456,
      reason: 'rate_limited',
    });
    // On ne martèle pas Discogs pendant la limite.
    expect(DiscogsService.getMarketplaceStats).not.toHaveBeenCalled();
  });

  it('getPrice retombe sur le prix marketplace sans suggestion', async () => {
    req.query = { releaseId: '456' };
    DiscogsService.getPriceSuggestions.mockResolvedValue({});
    DiscogsService.getMarketplaceStats.mockResolvedValue({
      num_for_sale: 10,
      lowest_price: { value: 27.35, currency: 'EUR' },
    });

    await DiscogsController.getPrice(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    const body = res.json.mock.calls[0][0];
    expect(body).toMatchObject({
      available: true,
      source: 'marketplace',
      currency: 'EUR',
      forSale: 10,
      lowest: 27.35,
      reference: { condition: null, label: '10 en vente', value: 27.35 },
    });
  });

  it('getPrice résout l\'id via UserAlbum (code-barres) et mémorise en base', async () => {
    req.query = { albumId: 'ua-1' };
    AlbumService.getUserAlbumForPrice.mockResolvedValue({
      album: { id: 'al-1', discogsId: null, barCode: '0724384960611', artist: 'Daft Punk', title: 'Discovery' },
      condition: { nameEN: 'near mint' },
    });
    DiscogsService.findReleaseId.mockResolvedValue(999);
    DiscogsService.getPriceSuggestions.mockResolvedValue({
      'Near Mint (NM or M-)': { currency: 'EUR', value: 12.5 },
      'Very Good Plus (VG+)': { currency: 'EUR', value: 9.8 },
    });

    await DiscogsController.getPrice(req, res);
    expect(DiscogsService.findReleaseId).toHaveBeenCalledWith({ barcode: '0724384960611' });
    expect(AlbumService.setDiscogsId).toHaveBeenCalledWith('al-1', 999);
    const body = res.json.mock.calls[0][0];
    expect(body.available).toBe(true);
    expect(body.reference).toEqual({ condition: 'near mint', label: 'Near Mint (NM or M-)', value: 12.5 });
  });

  it('getPrice utilise l\'id déjà mémorisé sans re-chercher', async () => {
    req.query = { albumId: 'ua-1' };
    AlbumService.getUserAlbumForPrice.mockResolvedValue({
      album: { id: 'al-1', discogsId: 777, barCode: null, artist: 'X', title: 'Y' },
      condition: null,
    });
    DiscogsService.getPriceSuggestions.mockResolvedValue({
      'Very Good Plus (VG+)': { currency: 'EUR', value: 5 },
    });

    await DiscogsController.getPrice(req, res);
    expect(DiscogsService.findReleaseId).not.toHaveBeenCalled();
    expect(AlbumService.setDiscogsId).not.toHaveBeenCalled();
    expect(DiscogsService.getPriceSuggestions).toHaveBeenCalledWith(777);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('getPrice retourne no_release si rien trouvé pour un album', async () => {
    req.query = { albumId: 'ua-1' };
    AlbumService.getUserAlbumForPrice.mockResolvedValue({
      album: { id: 'al-1', discogsId: null, barCode: null, artist: 'X', title: 'Y' },
      condition: null,
    });
    DiscogsService.findReleaseId.mockResolvedValue(null);

    await DiscogsController.getPrice(req, res);
    expect(res.json).toHaveBeenCalledWith({ available: false, reason: 'no_release' });
  });

  // ── prix moyen de la page release (bloc Statistiques) ──

  it('getPrice privilégie le prix moyen de la page release', async () => {
    req.query = { releaseId: '16070875' };
    DiscogsService.getPageStats.mockResolvedValue({
      average: 39.74,
      currency: 'EUR',
      low: 29,
      high: 84.72,
      lastSold: '26 août 2026',
    });

    await DiscogsController.getPrice(req, res);
    expect(DiscogsService.getPageStats).toHaveBeenCalledWith(16070875);
    expect(DiscogsService.getPriceSuggestions).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
    const body = res.json.mock.calls[0][0];
    expect(body.available).toBe(true);
    expect(body.source).toBe('release_page');
    expect(body.currency).toBe('EUR');
    expect(body.average).toBe(39.74);
    expect(body.low).toBe(29);
    expect(body.high).toBe(84.72);
    expect(body.lastSold).toBe('26 août 2026');
    expect(body.reference).toEqual({
      condition: null,
      label: 'Prix moyen des ventes',
      value: 39.74,
    });
  });

  it('getPrice bascule sur les suggestions si la page na pas de stats', async () => {
    req.query = { releaseId: '456' };
    DiscogsService.getPageStats.mockResolvedValue(null);
    DiscogsService.getPriceSuggestions.mockResolvedValue({
      'Very Good Plus (VG+)': { currency: 'EUR', value: 9.8 },
    });

    await DiscogsController.getPrice(req, res);
    expect(DiscogsService.getPriceSuggestions).toHaveBeenCalledWith(456);
    const body = res.json.mock.calls[0][0];
    expect(body.available).toBe(true);
    expect(body.source).toBe('price_suggestions');
    expect(body.reference.value).toBe(9.8);
  });

  // ── valeur de marché de la collection : 100 % locale ──

  it('getCollectionValue additionne les prix MÉMORISÉS (0 requête Discogs)', async () => {
    req.userId = 'cv-1';
    prisma.userAlbum.findMany.mockResolvedValue([
      { marketPrice: 40, marketPriceAt: new Date('2026-12-01'), marketPriceLabel: 'VG+', album: { id: 'a1', artist: 'At The Gates', title: 'Slaughter of the Soul' } },
      { marketPrice: 100, marketPriceAt: new Date('2026-12-02'), marketPriceLabel: 'NM', album: { id: 'a2', artist: 'Daft Punk', title: 'Discovery' } },
      { marketPrice: null, marketPriceAt: null, album: { id: 'a3', artist: 'X', title: 'Sans prix' } },
    ]);

    await DiscogsController.getCollectionValue(req, res);

    // Zéro appel Discogs : ni suggestions, ni résolution d'id.
    expect(DiscogsService.getPriceSuggestions).not.toHaveBeenCalled();
    expect(DiscogsService.findReleaseId).not.toHaveBeenCalled();
    expect(DiscogsService.getPageStats).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);

    const body = res.json.mock.calls[0][0];
    expect(body).toMatchObject({
      count: 3, priced: 2, unknown: 1, total: 140, average: 70,
      source: 'local', rateLimited: false,
    });
    expect(body.min).toMatchObject({ value: 40, title: 'Slaughter of the Soul', artist: 'At The Gates' });
    expect(body.max).toMatchObject({ value: 100, title: 'Discovery', artist: 'Daft Punk' });
    expect(body.pricedAt).toBe('2026-12-01T00:00:00.000Z');
  });

  it('getCollectionValue retombe sur le prix de l’album si l’exemplaire n’en a pas', async () => {
    req.userId = 'cv-2';
    prisma.userAlbum.findMany.mockResolvedValue([
      { marketPrice: null, marketPriceAt: null, album: { id: 'b1', artist: 'Y', title: 'Z', marketPrice: 12.5, marketPriceAt: new Date('2026-11-30') } },
    ]);

    await DiscogsController.getCollectionValue(req, res);

    const body = res.json.mock.calls[0][0];
    expect(body).toMatchObject({ count: 1, priced: 1, unknown: 0, total: 12.5, average: 12.5 });
    expect(DiscogsService.getPriceSuggestions).not.toHaveBeenCalled();
  });

  it('getCollectionValue signale les prix inconnus sans rien demander', async () => {
    req.userId = 'cv-3';
    prisma.userAlbum.findMany.mockResolvedValue([
      { marketPrice: null, marketPriceAt: null, album: { id: 'c1', artist: 'A', title: 'T' } },
    ]);

    await DiscogsController.getCollectionValue(req, res);

    const body = res.json.mock.calls[0][0];
    expect(body).toMatchObject({ count: 1, priced: 0, unknown: 1, total: 0, average: 0, min: null, max: null });
    expect(DiscogsService.getPriceSuggestions).not.toHaveBeenCalled();
    expect(DiscogsService.findReleaseId).not.toHaveBeenCalled();
  });

  it('getCollectionValue ne déclenche AUCUN appel même sur 169 exemplaires', async () => {
    req.userId = 'cv-4';
    prisma.userAlbum.findMany.mockResolvedValue(
      Array.from({ length: 169 }, (_, i) => ({
        marketPrice: i % 3 === 0 ? 10 : null,
        marketPriceAt: new Date('2026-12-01'),
        album: { id: 'al' + i, artist: 'A' + i, title: 'T' + i },
      })),
    );

    await DiscogsController.getCollectionValue(req, res);

    expect(DiscogsService.getPriceSuggestions).not.toHaveBeenCalled();
    expect(DiscogsService.findReleaseId).not.toHaveBeenCalled();
    expect(DiscogsService.getPageStats).not.toHaveBeenCalled();
    const body = res.json.mock.calls[0][0];
    expect(body).toMatchObject({ count: 169, priced: 57, unknown: 112, total: 570 });
  });

  // ── prix mémorisé en base : le fiche ne dépend plus de Discogs ──

  it('getPrice enregistre le prix obtenu sur l’album et l’exemplaire', async () => {
    req.query = { albumId: 'ua-persist' };
    AlbumService.getUserAlbumForPrice.mockResolvedValue({
      id: 'ua-persist',
      album: { id: 'al-1', discogsId: 456, barCode: null, artist: 'Daft Punk', title: 'Discovery' },
      condition: { nameEN: 'very good plus' },
    });
    DiscogsService.getPageStats.mockResolvedValue(null);
    DiscogsService.getPriceSuggestions.mockResolvedValue({
      'Very Good Plus (VG+)': { currency: 'EUR', value: 42.93 },
    });

    await DiscogsController.getPrice(req, res);

    expect(prisma.album.updateMany).toHaveBeenCalledWith({
      where: { id: 'al-1' },
      data: { marketPrice: 42.93, marketPriceAt: expect.any(Date) },
    });
    expect(prisma.userAlbum.updateMany).toHaveBeenCalledWith({
      where: { id: 'ua-persist' },
      data: { marketPrice: 42.93, marketPriceAt: expect.any(Date), marketPriceLabel: 'Very Good Plus (VG+)' },
    });
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('getPrice renvoie le dernier prix CONNU si Discogs est en 429', async () => {
    req.query = { albumId: 'ua-stored' };
    AlbumService.getUserAlbumForPrice.mockResolvedValue({
      id: 'ua-stored',
      album: { id: 'al-2', discogsId: 456, barCode: null, artist: 'Daft Punk', title: 'Discovery', marketPrice: 38.5, marketPriceAt: new Date('2026-12-20T10:00:00Z') },
      condition: { nameEN: 'near mint' },
    });
    DiscogsService.getPageStats.mockResolvedValue(null);
    const err = new Error('limite de débit');
    err.name = 'RateLimitedError';
    DiscogsService.getPriceSuggestions.mockRejectedValue(err);

    await DiscogsController.getPrice(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    const body = res.json.mock.calls[0][0];
    expect(body).toMatchObject({
      available: true,
      source: 'stored',
      stale: true,
      reason: 'rate_limited',
      value: 38.5,
      at: '2026-12-20T10:00:00.000Z',
    });
    expect(body.reference.value).toBe(38.5);
  });

  it('getPrice en 429 sans aucun prix connu garde reason rate_limited', async () => {
    req.query = { releaseId: '456' };
    DiscogsService.getPageStats.mockResolvedValue(null);
    const err = new Error('limite de débit');
    err.name = 'RateLimitedError';
    DiscogsService.getPriceSuggestions.mockRejectedValue(err);

    await DiscogsController.getPrice(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json.mock.calls[0][0]).toMatchObject({ available: false, reason: 'rate_limited' });
  });


  it('getPrice ne résout rien pour un album daté dans le futur', async () => {
    req.query = { albumId: 'future-1' };
    AlbumService.getUserAlbumForPrice.mockResolvedValue(null);
    AlbumService.getById.mockResolvedValue({
      id: 'future-1',
      title: 'Inside',
      artist: 'Kruder & Dorfmeister',
      releaseDate: new Date().getFullYear() + 1,
      discogsId: null,
      barCode: null,
    });

    await DiscogsController.getPrice(req, res);
    expect(DiscogsService.findReleaseId).not.toHaveBeenCalled();
    expect(AlbumService.setDiscogsId).not.toHaveBeenCalled();
    const body = res.json.mock.calls[0][0];
    expect(body).toEqual({ available: false, reason: 'no_release' });
  });

  it('getPrice transmet titre et artiste pour valider le match', async () => {
    req.query = { albumId: 'ok-1' };
    AlbumService.getUserAlbumForPrice.mockResolvedValue(null);
    AlbumService.getById.mockResolvedValue({
      id: 'ok-1',
      title: 'Discovery',
      artist: 'Daft Punk',
      releaseDate: 1997,
      discogsId: null,
      barCode: null,
    });
    DiscogsService.findReleaseId.mockResolvedValue(249504);
    DiscogsService.getPageStats.mockResolvedValue(null);
    DiscogsService.getPriceSuggestions.mockResolvedValue({
      'Very Good Plus (VG+)': { currency: 'EUR', value: 30 },
    });

    await DiscogsController.getPrice(req, res);
    expect(DiscogsService.findReleaseId).toHaveBeenCalledWith({
      query: 'Daft Punk Discovery',
      title: 'Discovery',
      artist: 'Daft Punk',
    });
    const body = res.json.mock.calls[0][0];
    expect(body.available).toBe(true);
    expect(body.discogsId).toBe(249504);
  });

  // ── import de la collection ──

  const vinylItem = (id, title, artist, extra = {}) => ({
    id,
    basic_information: {
      title,
      artists: [{ name: artist }],
      year: 2023,
      formats: [{ name: 'Vinyl', descriptions: ['LP', 'Album'] }],
      cover_image: 'https://img.example/cover.jpg',
      ...extra,
    },
  });

  it('importCollection garde les vinyles et écarte les CD', async () => {
    req.userId = 'imp-1';
    DiscogsService.getCollectionReleases.mockResolvedValue([
      vinylItem(111, 'Discovery', 'Daft Punk'),
      { id: 222, basic_information: { title: 'Random Access Memories', artists: [{ name: 'Daft Punk' }], formats: [{ name: 'CD', descriptions: ['Album'] }] } },
    ]);
    prisma.format.findMany.mockResolvedValue([{ id: 'f-lp', name: 'LP' }]);
    prisma.album.findFirst.mockResolvedValue(null);
    prisma.album.create.mockResolvedValue({ id: 'al-1' });
    prisma.userAlbum.findFirst.mockResolvedValue(null);
    prisma.userAlbum.create.mockResolvedValue({});

    await DiscogsController.importCollection(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    const body = res.json.mock.calls[0][0];
    expect(body).toMatchObject({ total: 2, vinyls: 1, skipped: 1, created: 1, imported: 1, alreadyIn: 0 });
    expect(prisma.album.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'imp-1',
        title: 'Discovery',
        artist: 'Daft Punk',
        discogsId: 111,
        formatId: 'f-lp',
      }),
    });
  });

  it('importCollection déduplique un exemplaire déjà en collection', async () => {
    req.userId = 'imp-2';
    DiscogsService.getCollectionReleases.mockResolvedValue([
      vinylItem(333, 'Urn', 'Ne Obliviscaris'),
    ]);
    prisma.format.findMany.mockResolvedValue([{ id: 'f-lp', name: 'LP' }]);
    prisma.album.findFirst.mockResolvedValue({ id: 'al-existing', discogsId: 333 });
    prisma.userAlbum.findFirst.mockResolvedValue({ id: 'ua-1' });

    await DiscogsController.importCollection(req, res);

    const body = res.json.mock.calls[0][0];
    expect(body).toMatchObject({ vinyls: 1, created: 0, imported: 0, alreadyIn: 1 });
    expect(prisma.album.create).not.toHaveBeenCalled();
    expect(prisma.userAlbum.create).not.toHaveBeenCalled();
  });

  it('importCollection branche l’id sur un album saisi à la main', async () => {
    req.userId = 'imp-3';
    DiscogsService.getCollectionReleases.mockResolvedValue([
      vinylItem(444, 'The Jester Race', 'In Flames'),
    ]);
    prisma.format.findMany.mockResolvedValue([{ id: 'f-lp', name: 'LP' }]);
    prisma.album.findFirst
      .mockResolvedValueOnce(null) // pas par discogsId
      .mockResolvedValueOnce({ id: 'al-manual', discogsId: null }); // titre+artiste
    prisma.album.update.mockResolvedValue({});
    prisma.userAlbum.findFirst.mockResolvedValue(null);
    prisma.userAlbum.create.mockResolvedValue({});

    await DiscogsController.importCollection(req, res);

    expect(prisma.album.update).toHaveBeenCalledWith({
      where: { id: 'al-manual' },
      data: { discogsId: 444 },
    });
    const body = res.json.mock.calls[0][0];
    expect(body).toMatchObject({ linked: 1, created: 0, imported: 1 });
    expect(prisma.album.create).not.toHaveBeenCalled();
  });

});