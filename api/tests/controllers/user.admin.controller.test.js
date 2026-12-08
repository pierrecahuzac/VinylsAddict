import { describe, it, expect, vi, beforeEach } from 'vitest';
import Usercontroller from '../../controllers/user.controller.js';
import { deleteUserAndAnonymize } from '../../services/user.service.js';

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    user: {
      findUnique: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock('../../database/prismaClient.js', () => ({ default: prismaMock }));
vi.mock('../../services/user.service.js', () => ({
  deleteUserAndAnonymize: vi.fn(),
}));

describe('Usercontroller admin', () => {
  let req, res;

  beforeEach(() => {
    req = { params: { id: 'target' }, userId: 'admin', body: {} };
    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    };
    vi.clearAllMocks();
    prismaMock.user.findUnique.mockImplementation(({ where }) =>
      Promise.resolve(
        where.id === 'admin'
          ? { id: 'admin', role: 'ADMIN' }
          : { id: 'target', role: 'USER' },
      ),
    );
    prismaMock.user.count.mockResolvedValue(2);
  });

  describe('adminDeleteUser', () => {
    it('refuse la suppression de son propre compte via l’admin', async () => {
      req.params.id = 'admin';

      await Usercontroller.adminDeleteUser(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(deleteUserAndAnonymize).not.toHaveBeenCalled();
    });

    it('retourne 404 si la cible n’existe pas', async () => {
      deleteUserAndAnonymize.mockResolvedValue({ ok: false, status: 404, message: 'Utilisateur introuvable' });

      await Usercontroller.adminDeleteUser(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('refuse de supprimer le dernier administrateur', async () => {
      prismaMock.user.findUnique.mockResolvedValue({ id: 'target', role: 'ADMIN' });
      prismaMock.user.count.mockResolvedValue(1);

      await Usercontroller.adminDeleteUser(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(deleteUserAndAnonymize).not.toHaveBeenCalled();
    });

    it('supprime et anonymise un utilisateur', async () => {
      deleteUserAndAnonymize.mockResolvedValue({ ok: true, albumsAnonymized: 3 });

      await Usercontroller.adminDeleteUser(req, res);

      expect(deleteUserAndAnonymize).toHaveBeenCalledWith('target');
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ albumsAnonymized: 3 }));
    });
  });

  describe('changeUserRole', () => {
    it('refuse de rétrograder le dernier administrateur', async () => {
      req.body.role = 'USER';
      prismaMock.user.findUnique.mockImplementation(({ where }) =>
        Promise.resolve({ id: where.id, role: 'ADMIN' }),
      );
      prismaMock.user.count.mockResolvedValue(1);

      await Usercontroller.changeUserRole(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(prismaMock.user.update).not.toHaveBeenCalled();
    });

    it('autorise la rétrogradation s’il reste un autre admin', async () => {
      req.body.role = 'USER';
      prismaMock.user.findUnique.mockImplementation(({ where }) =>
        Promise.resolve({ id: where.id, role: 'ADMIN' }),
      );
      prismaMock.user.count.mockResolvedValue(2);
      prismaMock.user.update.mockResolvedValue({});

      await Usercontroller.changeUserRole(req, res);

      expect(prismaMock.user.update).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('refuse un rôle invalide', async () => {
      req.body.role = 'SUPERADMIN';

      await Usercontroller.changeUserRole(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(prismaMock.user.update).not.toHaveBeenCalled();
    });
  });
});
