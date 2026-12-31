import { describe, it, expect, vi, beforeEach } from 'vitest';
import AlbumController from '../../controllers/album.controller.js';
import prisma from '../../database/prismaClient.js';
import jwt from 'jsonwebtoken';

vi.mock('../../database/prismaClient.js', () => ({
  default: {
    album: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    user: { findUnique: vi.fn() },
    artist: { upsert: vi.fn() },
    $transaction: vi.fn(),
  },
}));
vi.mock('jsonwebtoken');

describe('AlbumController', () => {
  let req, res;

  beforeEach(() => {
    req = { params: {}, query: {}, body: {}, cookies: {} };
    res = { status: vi.fn().mockReturnThis(), json: vi.fn(), setHeader: vi.fn() };
    vi.clearAllMocks();
    prisma.album.count.mockResolvedValue(0);
  });

  it('getAllAlbums returns 200 with albums', async () => {
    prisma.album.findMany.mockResolvedValue([{ id: '1', title: 'T', artist: 'A' }]);
    await AlbumController.getAllAlbums(req, res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ title: 'T' })]));
  });

  it('getAllAlbums paginate et trie via les query params', async () => {
    req.query = { take: '12', skip: '24', sort: 'year', order: 'asc' };
    prisma.album.findMany.mockResolvedValue([{ id: '3', title: 'T3', artist: 'A' }]);
    prisma.album.count.mockResolvedValue(37);

    await AlbumController.getAllAlbums(req, res);

    expect(prisma.album.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 12,
        skip: 24,
        orderBy: { releaseDate: 'asc' },
      }),
    );
    expect(res.setHeader).toHaveBeenCalledWith('X-Total-Count', '37');
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('getAllAlbums transmet la recherche q (titre ou artiste) au service', async () => {
    req.query = { q: 'pink' };
    prisma.album.findMany.mockResolvedValue([]);

    await AlbumController.getAllAlbums(req, res);

    expect(prisma.album.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [
            { title: { contains: 'pink', mode: 'insensitive' } },
            { artists: { some: { name: { contains: 'pink', mode: 'insensitive' } } } },
          ],
        },
      }),
    );
    expect(prisma.album.count).toHaveBeenCalledWith({ where: expect.any(Object) });
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('create returns 400 if title/artist/formatId missing', async () => {
    req.cookies.va_token = 'tok';
    jwt.verify.mockReturnValue({ userId: 'u1' });
    req.userId = 'u1';
    req.body = { artist: 'A', formatId: 'f1' };
    await AlbumController.create(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('create returns 400 if year is not numeric', async () => {
    req.cookies.va_token = 'tok';
    jwt.verify.mockReturnValue({ userId: 'u1' });
    req.userId = 'u1';
    req.body = { title: 'T', artist: 'A', formatId: 'f1', year: 'abc' };
    await AlbumController.create(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('create : releaseMonth hors plage refusé (400)', async () => {
    req.userId = 'u1';
    req.body = { title: 'T', artist: 'A', formatId: 'f1', year: 1995, releaseMonth: 13 };
    await AlbumController.create(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'releaseMonth doit être un entier entre 1 et 12.' }));
  });

  it('create : jour sans mois refusé (400)', async () => {
    req.userId = 'u1';
    req.body = { title: 'T', artist: 'A', formatId: 'f1', year: 1995, releaseDay: 13 };
    await AlbumController.create(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Le jour de sortie nécessite un mois.' }));
  });

  // ── getOneAlbum : isOwner (créateur ou admin) ──

  it('getOneAlbum : créateur → isOwner true, uuid jamais exposé', async () => {
    req.params = { id: 'a1' };
    req.userId = 'user-1';
    prisma.album.findUnique.mockResolvedValue({ id: 'a1', title: 'T', userId: 'user-1' });

    await AlbumController.getOneAlbum(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    const body = res.json.mock.calls[0][0];
    expect(body.isOwner).toBe(true);
    expect(body.userId).toBeUndefined();
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('getOneAlbum : admin → isOwner true même sans être créateur', async () => {
    req.params = { id: 'a2' };
    req.userId = 'admin-1';
    prisma.album.findUnique.mockResolvedValue({ id: 'a2', title: 'T', userId: 'autre' });
    prisma.user.findUnique.mockResolvedValue({ id: 'admin-1', role: 'ADMIN' });

    await AlbumController.getOneAlbum(req, res);

    const body = res.json.mock.calls[0][0];
    expect(body.isOwner).toBe(true);
    expect(body.userId).toBeUndefined();
  });

  it('getOneAlbum : simple utilisateur → isOwner false', async () => {
    req.params = { id: 'a3' };
    req.userId = 'user-2';
    prisma.album.findUnique.mockResolvedValue({ id: 'a3', title: 'T', userId: 'autre' });
    prisma.user.findUnique.mockResolvedValue({ id: 'user-2', role: 'USER' });

    await AlbumController.getOneAlbum(req, res);

    const body = res.json.mock.calls[0][0];
    expect(body.isOwner).toBe(false);
    expect(body.userId).toBeUndefined();
  });

  it('getOneAlbum : anonyme → isOwner false sans requête utilisateur', async () => {
    req.params = { id: 'a4' };
    prisma.album.findUnique.mockResolvedValue({ id: 'a4', title: 'T', userId: 'createur' });

    await AlbumController.getOneAlbum(req, res);

    const body = res.json.mock.calls[0][0];
    expect(body.isOwner).toBe(false);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('getOneAlbum : 404 si album introuvable', async () => {
    req.params = { id: 'inconnu' };
    prisma.album.findUnique.mockResolvedValue(null);

    await AlbumController.getOneAlbum(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  // ── update : fiche catalogue élargie ──

  const setupUpdate = (existing) => {
    req.params = { id: 'a1' };
    req.userId = 'u1';
    prisma.album.findUnique.mockResolvedValue(existing ?? { id: 'a1', userId: 'u1' });
    prisma.user.findUnique.mockResolvedValue({ id: 'u1', role: 'USER' });
    prisma.album.update.mockResolvedValue({ id: 'a1', title: 'T' });
    prisma.artist.upsert.mockResolvedValue({ id: 'ar1', name: 'A2' });
  };

  it('update élargi : champs techniques + relations envoyés à Prisma', async () => {
    setupUpdate();
    req.body = {
      title: 'T2', artist: 'A2', year: 1990, color: 'bleu',
      coverUrl: 'http://x', editionSize: 5,
      barCode: '0191400012345', trackCount: 8, diskNumber: 2,
      formatId: 'f2', vinylVariantId: 'v1', genreId: 'g1', styleId: 's1',
    };

    await AlbumController.update(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    const args = prisma.album.update.mock.calls[0][0];
    expect(args.where).toEqual({ id: 'a1' });
    expect(args.data).toEqual(
      expect.objectContaining({
        title: 'T2',
        releaseDate: 1990,
        barCode: '0191400012345',
        trackCount: 8,
        diskNumber: 2,
        format: { connect: { id: 'f2' } },
        vinylVariant: { connect: { id: 'v1' } },
        genres: { set: [{ id: 'g1' }] },
        styles: { set: [{ id: 's1' }] },
        artists: { set: [{ id: 'ar1' }] },
      }),
    );
  });

  it('update : champ absent = inchangé (aucune clé technique dans le corps)', async () => {
    setupUpdate();
    req.body = { title: 'T3' };

    await AlbumController.update(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    const data = prisma.album.update.mock.calls[0][0].data;
    expect(data.title).toBe('T3');
    expect(data.barCode).toBeUndefined();
    expect(data.trackCount).toBeUndefined();
    expect(data.diskNumber).toBeUndefined();
    expect(data.releaseDate).toBeUndefined();
    expect(data.format).toBeUndefined();
    expect(data.genres).toBeUndefined();
    expect(data.styles).toBeUndefined();
  });

  it('update : vide / null = effacé', async () => {
    setupUpdate();
    req.body = { barCode: '', trackCount: '', diskNumber: null, vinylVariantId: '', genreId: null, styleId: '' };

    await AlbumController.update(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    const data = prisma.album.update.mock.calls[0][0].data;
    expect(data.barCode).toBeNull();
    expect(data.trackCount).toBeNull();
    expect(data.diskNumber).toBeNull();
    expect(data.vinylVariant).toEqual({ disconnect: true });
    expect(data.genres).toEqual({ set: [] });
    expect(data.styles).toEqual({ set: [] });
  });

  it('update : barCode null explicite effacé (pas la chaîne "null")', async () => {
    setupUpdate();
    req.body = { barCode: null };

    await AlbumController.update(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(prisma.album.update.mock.calls[0][0].data.barCode).toBeNull();
  });

  it('update : formatId vide refusé (400)', async () => {
    setupUpdate();
    req.body = { formatId: '' };

    await AlbumController.update(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'formatId est requis.' }));
    expect(prisma.album.update).not.toHaveBeenCalled();
  });

  it('update : trackCount non numérique refusé (400)', async () => {
    setupUpdate();
    req.body = { trackCount: 'abc' };

    await AlbumController.update(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(prisma.album.update).not.toHaveBeenCalled();
  });

  it('update : diskNumber négatif refusé (400)', async () => {
    setupUpdate();
    req.body = { diskNumber: -2 };

    await AlbumController.update(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'diskNumber doit être un entier positif.' }));
    expect(prisma.album.update).not.toHaveBeenCalled();
  });

  it('update : date précise (année + mois + jour) transmise à Prisma', async () => {
    setupUpdate();
    req.body = { year: 1995, releaseMonth: 6, releaseDay: 13 };

    await AlbumController.update(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    const data = prisma.album.update.mock.calls[0][0].data;
    expect(data.releaseDate).toBe(1995);
    expect(data.releaseMonth).toBe(6);
    expect(data.releaseDay).toBe(13);
  });

  it('update : mois/jour absents = inchangés (aucune clé date précise)', async () => {
    setupUpdate({ id: 'a1', userId: 'u1', releaseDate: 1995, releaseMonth: 6, releaseDay: 13 });
    req.body = { title: 'T4' };

    await AlbumController.update(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    const data = prisma.album.update.mock.calls[0][0].data;
    expect(data.releaseMonth).toBeUndefined();
    expect(data.releaseDay).toBeUndefined();
  });

  it('update : effacer l’année emporte mois et jour', async () => {
    setupUpdate({ id: 'a1', userId: 'u1', releaseDate: 1995, releaseMonth: 6, releaseDay: 13 });
    req.body = { year: null };

    await AlbumController.update(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    const data = prisma.album.update.mock.calls[0][0].data;
    expect(data.releaseDate).toBeNull();
    expect(data.releaseMonth).toBeNull();
    expect(data.releaseDay).toBeNull();
  });

  it('update : jour sans mois refusé (400)', async () => {
    setupUpdate();
    req.body = { year: 1995, releaseDay: 13 };

    await AlbumController.update(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(prisma.album.update).not.toHaveBeenCalled();
  });

  it('update : mois sans année refusé (400)', async () => {
    setupUpdate();
    req.body = { releaseMonth: 6 };

    await AlbumController.update(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(prisma.album.update).not.toHaveBeenCalled();
  });

  it('update : 31 février refusé (400)', async () => {
    setupUpdate();
    req.body = { year: 1995, releaseMonth: 2, releaseDay: 31 };

    await AlbumController.update(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Jour invalide pour ce mois.' }));
    expect(prisma.album.update).not.toHaveBeenCalled();
  });

  it('update : relation inexistante → 400 Référence introuvable', async () => {
    setupUpdate();
    req.body = { formatId: 'f-x', title: 'T' };
    prisma.album.update.mockRejectedValue({ code: 'P2003' });

    await AlbumController.update(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Référence introuvable (format, variante, genre ou style).' }));
  });

  it('update : 404 si album introuvable', async () => {
    setupUpdate();
    prisma.album.findUnique.mockResolvedValue(null);

    await AlbumController.update(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    expect(prisma.album.update).not.toHaveBeenCalled();
  });

  it('update : 403 utilisateur simple sur fiche étrangère', async () => {
    setupUpdate({ id: 'a1', userId: 'autre' });
    req.userId = 'u2';
    prisma.user.findUnique.mockResolvedValue({ id: 'u2', role: 'USER' });

    await AlbumController.update(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(prisma.album.update).not.toHaveBeenCalled();
  });

  it('update : admin autorisé même sur fiche étrangère', async () => {
    setupUpdate({ id: 'a1', userId: 'autre' });
    req.userId = 'admin-1';
    prisma.user.findUnique.mockResolvedValue({ id: 'admin-1', role: 'ADMIN' });

    await AlbumController.update(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(prisma.album.update).toHaveBeenCalled();
  });
});
