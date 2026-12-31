import prisma from "../database/prismaClient.js";
import bcryptjs from "bcryptjs";
import jwt from "jsonwebtoken";
import { deleteUserAndAnonymize } from "../services/user.service.js";
import { AlbumService, mapAlbum } from "../services/album.service.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Durée de la session : 7 jours, renouvelée à chaque ouverture de l'app (checkToken).
const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;
const SESSION_JWT_EXPIRES_IN = "7d";

const sessionCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV !== "development",
  sameSite: process.env.NODE_ENV !== "development" ? "none" : "lax",
  partitioned: process.env.NODE_ENV !== "development",
  maxAge: SESSION_DURATION_MS,
});

const clearSessionCookieOptions = () => {
  const { maxAge: _maxAge, ...options } = sessionCookieOptions();
  return options;
};

const Usercontroller = {
  signup: async (req, res) => {
    
    try {
      const { email, password, passwordConfirmation, username } = req.body;

      if (!email || !password) {
        return res.status(400).json({ message: "Email et mot de passe requis." });
      }
      if (password.length < 8) {
        return res.status(400).json({ message: "Le mot de passe doit faire au moins 8 caractères." });
      }
      if (password !== passwordConfirmation) {
        return res.status(400).json({ message: "Passwords do not match" });
      }

      const foundUser = await prisma.user.findUnique({
        where: {
          email,
        },
      });

      if (foundUser) {
        return res.status(409).json({
          message: `Une erreur est survenue lors de l'inscription. Vérifie tes informations ou essaie de te connecter.`,
        });
      }

      if (username) {
        const foundUsername = await prisma.user.findFirst({
          where: { username },
        });

        if (foundUsername) {
          return res.status(409).json({
            message: "Ce nom d'utilisateur est déjà utilisé.",
          });
        }
      }

      const hashedPassword = await bcryptjs.hash(password, 10);
      const newUser = await prisma.user.create({
        data: {
          email,
          password: hashedPassword,
          username,
          canConnect: true,
        },
      });

      const { password: _, ...userWithoutPassword } = newUser;

      return res
        .status(201)
        .json({ message: "User créé !", user: userWithoutPassword });
    } catch (error) {
      console.error("Signup error:", error);
      return res
        .status(500)
        .json({ error: "Une erreur est survenue lors de l'inscription." });
    }
  },
  login: async (req, res) => {
    
    try {
      const { identifier, email, username, password } = req.body;
      const loginIdentifier = (identifier ?? email ?? username ?? "").trim();

      if (!loginIdentifier || !password) {
        return res
          .status(400)
          .json({ message: "Email/nom d'utilisateur et mot de passe requis." });
      }

      if (loginIdentifier.includes("@") && !EMAIL_REGEX.test(loginIdentifier)) {
        return res.status(400).json({ message: "Format d'email invalide." });
      }

      let user = await prisma.user.findUnique({
        where: {
          email: loginIdentifier,
        },
      });

      if (!user) {
        user = await prisma.user.findFirst({
          where: {
            username: loginIdentifier,
          },
        });
      }

      if (!user) {
        return res
          .status(401)
          .json({ message: "Identifiants incorrects." });
      }
      if (!user.canConnect) {
        return res.status(401).json({
          message: `Impossible de se connecter avec cet utilisateur.`,
        });
      }
      const comparePassword = await bcryptjs.compare(password, user.password);

      if (!comparePassword) {
        return res
          .status(401)
          .json({ message: "Identifiants incorrects." });
      }
      delete user.password;
      const jwtToken = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, {
        expiresIn: SESSION_JWT_EXPIRES_IN,
      });
      res.cookie("va_token", jwtToken, sessionCookieOptions());
      return res
        .status(200)
        .json({ message: "Login successful", user, isLogged: true });
    } catch (error) {
      console.error("Login error:", error);
      return res.status(500).json({ error: "Erreur lors de la connexion." });
    }
  },
  logout: (req, res) => {
    res.clearCookie("va_token", clearSessionCookieOptions());
    return res
      .status(200)
      .json({ message: "Logout successful", isLogged: false });
  },
  checkToken: async (req, res) => {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({
        message: "Unauthorized",
      });
    }

    try {
      const user = await prisma.user.findUnique({
        where: {
          id: userId,
        },
      });
      if (!user) {
        return res
          .status(404)
          .json({ message: "User not found", isLogged: false });
      }
      if (user) {
        delete user.password;
        // Session glissante : chaque ouverture de l'app prolonge la connexion.
        const jwtToken = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, {
          expiresIn: SESSION_JWT_EXPIRES_IN,
        });
        res.cookie("va_token", jwtToken, sessionCookieOptions());
        return res.status(200).json({ user: user, isLogged: true });
      } else {
        return res.status(401).json({ message: "Unauthorized" });
      }
    } catch (error) {
      console.error("CheckToken error:", error);
      return res.status(500).json({ error: "Erreur de vérification." });
    }
  },
  getOneUserAlbum: async (req, res) => {
    const id = req.params.id;
    const userId = req.userId;

    if (!userId) {
      return res.status(401).json({
        message: "Unauthorized",
      });
    }
    try {
      // FIX IDOR: On vérifie que l'album appartient bien au userId
      const userAlbum = await prisma.userAlbum.findFirst({
        where: {
          id: id,
          userId: userId,
        },
        include: {
          album: {
            include: {
              vinylVariant: true,
              format: true,
              styles: true,
              genres: true,
              artists: true,
            },
          },
          condition: true,
          images: true,
        },
      });

      if (!userAlbum) {
        return res
          .status(404)
          .json({ message: `Détails de l'album introuvables` });
      }
      // Ouverture de la fiche collection : complète la date de sortie
      // précise depuis Discogs si elle manque encore (voir album.service).
      if (userAlbum.album) {
        userAlbum.album = mapAlbum(await AlbumService.enrichReleaseDate(userAlbum.album));
      }
      return res
        .status(200)
        .json({ userAlbum, message: `Détails de l'album trouvés` });
    } catch (error) {
      console.error("getOneUserAlbum error:", error);
      return res
        .status(500)
        .json({ error: "Erreur lors de la récupération de l'album." });
    }
  },

  checkAlbumInCollection: async (req, res) => {
    const albumId = req.params.id;
    const userId = req.userId;

    if (!userId) {
      return res.status(401).json({
        message: "Unauthorized",
      });
    }
    try {
      const userAlbum = await prisma.userAlbum.findFirst({
        where: {
          albumId: albumId,
          userId: userId,
        },
      });

      if (!userAlbum) {
        return res
          .status(404)
          .json({ message: `Album non présent dans la collection` });
      }
      return res
        .status(200)
        .json({ userAlbum, message: `Album présent dans la collection` });
    } catch (error) {
      console.error("checkAlbumInCollection error:", error);
      return res.status(500).json({ error: "Erreur de vérification." });
    }
  },
  getAllUserAlbums: async (req, res) => {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({
        message: "Unauthorized",
      });
    }
    try {
      const allUserAlbums = await prisma.userAlbum.findMany({
        where: {
          userId,
        },
        include: {
          album: {
            include: {
              vinylVariant: true,
              format: true,
              styles: true,
              genres: true,
              artists: true,
            },
          },
          images: true,
          condition: true,
        },
      });

      allUserAlbums.forEach((ua) => { ua.album = mapAlbum(ua.album); });
      if (allUserAlbums.length < 1) {
        return res
          .status(200)
          .json({ message: `Collection vide`, allUserAlbums });
      }
      return res.status(200).json({
        allUserAlbums,
        message: `Liste des albums dans la collection`,
      });
    } catch (error) {
      console.error("getAllUserAlbums error:", error);
      return res
        .status(500)
        .json({ error: "Erreur lors de la récupération de la collection." });
    }
  },
  changePassword: async (req, res) => {
    const userId = req.userId;
    const { currentPassword, newPassword, newPasswordConfirmation } = req.body;

    if (!userId) {
      return res.status(401).json({
        message: "Unauthorized",
      });
    }
    try {
      const user = await prisma.user.findUnique({
        where: {
          id: userId,
        },
      });

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const isCurrentPasswordValid = await bcryptjs.compare(
        currentPassword,
        user.password,
      );

      if (!isCurrentPasswordValid) {
        return res
          .status(400)
          .json({ message: "Current password is incorrect" });
      }

      if (newPassword !== newPasswordConfirmation) {
        return res.status(400).json({ message: "New passwords do not match" });
      }

      const hashedNewPassword = await bcryptjs.hash(newPassword, 10);

      await prisma.user.update({
        where: {
          id: userId,
        },
        data: {
          password: hashedNewPassword,
        },
      });

      return res.status(200).json({ message: "Password changed successfully" });
    } catch (error) {
      console.error("changePassword error:", error);
      return res
        .status(500)
        .json({ error: "Erreur lors du changement de mot de passe." });
    }
  },
  getUserRole: async (req, res) => {
    const userId = req.userId;
    try {
      const user = await prisma.user.findUnique({
        where: {
          id: userId,
        },
      });

      if (user) {
        return res.status(200).json({
          role: user.role,
        });
      }
    } catch (error) {
      console.error("getUserRole error:", error);
    }
  },
  getAdminStats: async (req, res) => {
    try {
      const systemEmail = process.env.SYSTEM_USER_EMAIL || "system@va.eu";
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

      const [
        totalUsers,
        adminUsers,
        blockedUsers,
        recentUsers,
        totalAlbums,
        collectionItems,
        collectionValue,
        wishlistItems,
        photos,
        genres,
        mostOwnedAlbums,
        latestUsers,
      ] = await Promise.all([
        prisma.user.count({ where: { email: { not: systemEmail } } }),
        prisma.user.count({ where: { role: "ADMIN" } }),
        prisma.user.count({
          where: { canConnect: false, email: { not: systemEmail } },
        }),
        prisma.user.count({
          where: { createdAt: { gte: thirtyDaysAgo }, email: { not: systemEmail } },
        }),
        prisma.album.count(),
        prisma.userAlbum.count(),
        prisma.userAlbum.aggregate({ _sum: { price: true } }),
        prisma.wishlist.count(),
        prisma.collectionImage.count(),
        prisma.genre.findMany({
          select: { id: true, name: true, _count: { select: { albums: true } } },
        }),
        prisma.album.findMany({
          select: {
            id: true,
            title: true,
            artists: { select: { name: true } },
            coverUrl: true,
            _count: { select: { userAlbums: true } },
          },
          orderBy: { userAlbums: { _count: "desc" } },
          take: 5,
        }),
        prisma.user.findMany({
          where: { email: { not: systemEmail } },
          orderBy: { createdAt: "desc" },
          take: 5,
          select: {
            id: true,
            username: true,
            email: true,
            role: true,
            createdAt: true,
          },
        }),
      ]);

      const topGenres = genres
        .map((genre) => ({
          id: genre.id,
          name: genre.name,
          count: genre._count.albums,
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

      return res.status(200).json({
        users: {
          total: totalUsers,
          admins: adminUsers,
          blocked: blockedUsers,
          recent: recentUsers,
        },
        albums: { total: totalAlbums },
        collection: {
          items: collectionItems,
          value: collectionValue._sum.price || 0,
          photos,
        },
        wishlist: { items: wishlistItems },
        topGenres,
        mostOwnedAlbums: mostOwnedAlbums
          .filter((album) => album._count.userAlbums > 0)
          .map((album) => ({
            id: album.id,
            title: album.title,
            artist: (album.artists || []).map((a) => a.name).join(", "),
            artists: (album.artists || []).map((a) => a.name),
            coverUrl: album.coverUrl,
            owners: album._count.userAlbums,
          })),
        latestUsers,
      });
    } catch (error) {
      console.error("getAdminStats error:", error);
      return res
        .status(500)
        .json({ error: "Erreur lors du calcul des statistiques." });
    }
  },
  getAllUsers: async (req, res) => {
    const userId = req.userId;
    const verifyUserIsAdmin = await prisma.user.findUnique({
      where: {
        id: userId,
      },
    });
    if (!verifyUserIsAdmin || verifyUserIsAdmin.role !== "ADMIN") {
      return res.status(403).json("Utilisateur non autorisé");
    }
    try {
      const users = await prisma.user.findMany();

      const usersWithoutPassword = users.map((user) => {
        const { password, ...userWithoutPassword } = user;
        return userWithoutPassword;
      });

      return res.status(200).json({ users: usersWithoutPassword });
    } catch (error) {
      console.error("getAllUsers error:", error);
    }
  },
  getById: async (req, res) => {
    const { id } = req.params;
    const userId = req.userId;
    const verifyUserIsAdmin = await prisma.user.findUnique({
      where: {
        id: userId,
      },
    });
    if (!verifyUserIsAdmin || verifyUserIsAdmin.role !== "ADMIN") {
      return res.status(403).json("Utilisateur non autorisé");
    }
    try {
      const user = await prisma.user.findUnique({
        where: {
          id,
        },
      });

      if (user) {
        delete user.password;
        return res.status(200).json({ ...user });
      }
    } catch (error) {
      console.error("getById error:", error);
    }
  },
  changeAuthorizationToConnect: async (req, res) => {
    const userId = req.userId;
    const { id } = req.params;
    const verifyUserIsAdmin = await prisma.user.findUnique({
      where: {
        id: userId,
      },
    });
    if (!verifyUserIsAdmin || verifyUserIsAdmin.role !== "ADMIN") {
      return res.status(403).json("Utilisateur non autorisé");
    }
    try {
      const findUser = await prisma.user.findUnique({
        where: {
          id,
        },
      });
      if (!findUser) {
        return res.status(404).json({
          message: "Utilisateur introuvable",
        });
      }
      if (
        findUser.role === "ADMIN" &&
        req.body.canConnect === false
      ) {
        const connectableAdmins = await prisma.user.count({
          where: { role: "ADMIN", canConnect: true },
        });
        if (connectableAdmins <= 1) {
          return res.status(400).json({
            message: "Impossible de bloquer le dernier administrateur.",
          });
        }
      }
      await prisma.user.update({
        where: {
          id,
        },
        data: {
          canConnect: req.body.canConnect,
        },
      });

      return res.status(200).json({
        message: "Utilisateur modifié",
      });
    } catch (error) {
      return res.status(500).json({
        message: error,
      });
    }
  },
  changeUserRole: async (req, res) => {
    const userId = req.userId;
    const { id } = req.params;
    const verifyUserIsAdmin = await prisma.user.findUnique({
      where: {
        id: userId,
      },
    });
    if (!verifyUserIsAdmin || verifyUserIsAdmin.role !== "ADMIN") {
      return res.status(403).json("Utilisateur non autorisé");
    }
    try {
      const findUser = await prisma.user.findUnique({
        where: {
          id,
        },
      });
      if (!findUser) {
        return res.status(404).json({
          message: "Utilisateur introuvable",
        });
      }
      const nextRole = req.body.role;
      if (nextRole !== "USER" && nextRole !== "ADMIN") {
        return res.status(400).json({ message: "Rôle invalide." });
      }
      if (findUser.role === "ADMIN" && nextRole !== "ADMIN") {
        const adminCount = await prisma.user.count({
          where: { role: "ADMIN" },
        });
        if (adminCount <= 1) {
          return res.status(400).json({
            message: "Impossible de retirer le dernier administrateur.",
          });
        }
      }
      await prisma.user.update({
        where: {
          id,
        },
        data: {
          role: nextRole,
        },
      });

      return res.status(200).json({
        message: "Rôle de l'utilisateur modifié",
      });
    } catch (error) {
      return res.status(500).json({
        message: error,
      });
    }
  },
  adminDeleteUser: async (req, res) => {
    const userId = req.params.id;
    if (!userId) {
      return res.status(400).json({ message: "Identifiant utilisateur requis." });
    }
    if (userId === req.userId) {
      return res.status(400).json({
        message: "Utilise la suppression de ton propre compte depuis ton profil.",
      });
    }
    try {
      const targetUser = await prisma.user.findUnique({
        where: { id: userId },
      });
      if (targetUser?.role === "ADMIN") {
        const adminCount = await prisma.user.count({
          where: { role: "ADMIN" },
        });
        if (adminCount <= 1) {
          return res.status(400).json({
            message: "Impossible de supprimer le dernier administrateur.",
          });
        }
      }
      const result = await deleteUserAndAnonymize(userId);
      if (!result.ok) {
        return res.status(result.status).json({ message: result.message });
      }

      console.log(`adminDeleteUser: ${result.albumsAnonymized} album(s) réassigné(s) au compte système pour user ${userId}`);

      return res.status(200).json({
        message: "Utilisateur supprimé, collection purgée, vinyles anonymisés.",
        albumsAnonymized: result.albumsAnonymized,
      });
    } catch (error) {
      console.error("adminDeleteUser error:", error);
      return res.status(500).json({ error: "Erreur lors de la suppression de l'utilisateur." });
    }
  },
  deleteAccount: async (req, res) => {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    try {
      const result = await deleteUserAndAnonymize(userId);
      if (!result.ok) {
        return res.status(result.status).json({ message: result.message });
      }

      console.log(`deleteAccount: ${result.albumsAnonymized} album(s) réassigné(s) au compte système pour user ${userId}`);

      res.clearCookie("va_token", clearSessionCookieOptions());

      return res.status(200).json({ message: "Compte supprimé, collection purgée, vinyles anonymisés." });
    } catch (error) {
      console.error("deleteAccount error:", error);
      return res.status(500).json({ error: "Erreur lors de la suppression du compte." });
    }
  },
};

export default Usercontroller;
