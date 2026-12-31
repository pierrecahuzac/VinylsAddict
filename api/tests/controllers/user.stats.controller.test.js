import { describe, it, expect, vi, beforeEach } from 'vitest';
import Usercontroller from '../../controllers/user.controller.js';
import prisma from '../../database/prismaClient.js';

vi.mock('../../database/prismaClient.js', () => ({
  default: {
    user: { count: vi.fn(), findMany: vi.fn() },
    album: { count: vi.fn(), findMany: vi.fn() },
    userAlbum: { count: vi.fn(), aggregate: vi.fn() },
    wishlist: { count: vi.fn() },
    collectionImage: { count: vi.fn() },
    genre: { findMany: vi.fn() },
  },
}));

describe('Usercontroller.getAdminStats', () => {
  let req, res;

  beforeEach(() => {
    req = { userId: 'admin' };
    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    };
    vi.clearAllMocks();

    prisma.user.count.mockResolvedValue(12);
    prisma.user.findMany.mockResolvedValue([
      {
        id: 'u1',
        username: 'CrateDigger',
        email: 'crate@va.eu',
        role: 'USER',
        createdAt: new Date('2026-12-01T10:00:00Z'),
      },
    ]);
    prisma.album.count.mockResolvedValue(42);
    prisma.album.findMany.mockResolvedValue([
      {
        id: 'a1',
        title: 'Discovery',
        artists: [{ name: 'Daft Punk' }],
        coverUrl: 'https://cover/1.jpg',
        _count: { userAlbums: 3 },
      },
      {
        id: 'a2',
        title: 'Never owned',
        artists: [{ name: 'Nobody' }],
        coverUrl: null,
        _count: { userAlbums: 0 },
      },
    ]);
    prisma.userAlbum.count.mockResolvedValue(25);
    prisma.userAlbum.aggregate.mockResolvedValue({ _sum: { price: 1234.5 } });
    prisma.wishlist.count.mockResolvedValue(9);
    prisma.collectionImage.count.mockResolvedValue(17);
    prisma.genre.findMany.mockResolvedValue([
      { id: 'g1', name: 'Rock', _count: { albums: 20 } },
      { id: 'g2', name: 'Jazz', _count: { albums: 7 } },
    ]);
  });

  it('retourne les statistiques agrégées', async () => {
    await Usercontroller.getAdminStats(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        users: expect.objectContaining({ total: 12, admins: 12, blocked: 12, recent: 12 }),
        albums: { total: 42 },
        collection: { items: 25, value: 1234.5, photos: 17 },
        wishlist: { items: 9 },
        topGenres: [
          { id: 'g1', name: 'Rock', count: 20 },
          { id: 'g2', name: 'Jazz', count: 7 },
        ],
        mostOwnedAlbums: [
          {
            id: 'a1',
            title: 'Discovery',
            artist: 'Daft Punk',
            artists: ['Daft Punk'],
            coverUrl: 'https://cover/1.jpg',
            owners: 3,
          },
        ],
      }),
    );
  });

  it('arrondit la valeur de collection à 0 quand aucun prix n’est renseigné', async () => {
    prisma.userAlbum.aggregate.mockResolvedValue({ _sum: { price: null } });

    await Usercontroller.getAdminStats(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: expect.objectContaining({ value: 0 }),
      }),
    );
  });

  it('retourne 500 en cas d’erreur Prisma', async () => {
    prisma.album.count.mockRejectedValue(new Error('db down'));

    await Usercontroller.getAdminStats(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Erreur lors du calcul des statistiques.',
    });
  });
});
