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
            { artist: { contains: 'pink', mode: 'insensitive' } },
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
});
