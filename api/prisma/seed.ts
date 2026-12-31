import "dotenv/config";
import prisma from "../database/prismaClient.js";
import datas from "./seedData.json" with { type: "json" };
import bcrypt from "bcryptjs";

const seedDB = async () => {
  
  for (const genreData of datas.genres) {
    const genre = await prisma.genre.upsert({
      where: { name: genreData.name },
      update: {},
      create: {
        name: genreData.name,
      },
    });

    for (const styleName of genreData.styles) {
      await prisma.style.upsert({
        where: { name: styleName },
        update: { genreId: genre.id },
        create: {
          name: styleName,
          genreId: genre.id,
        },
      });
    }
  }

 
  for (const condition of datas.conditions) {
    await prisma.condition.upsert({
      where: { nameEN: condition.nameEN },
      update: {},
      create: condition,
    });
  }


  for (const variant of datas.vinylVariants) {
    await prisma.vinylVariant.upsert({
      where: { nameEN: variant.nameEN },
      update: {},
      create: variant,
    });
  }

  for (const format of datas.formats) {
    await prisma.format.upsert({
      where: { name: format.name },
      update: {},
      create: format,
    });
  }

  const saltRounds = 10;
const passwordToHash = process.env.DEV_USER_PASSWORD;

if (!passwordToHash) {
  throw new Error("La variable d'environnement DEV_USER_PASSWORD est requise pour le seeding.");
}

const hashedPassword = await bcrypt.hash(passwordToHash, saltRounds);

// Compte système : propriétaire des albums anonymisés (non connectable)
const systemEmail = process.env.SYSTEM_USER_EMAIL || "system@va.eu";
const systemUsername = process.env.SYSTEM_USERNAME || "Système";
const systemPassword = await bcrypt.hash(`system-${Date.now()}-${Math.random()}`, saltRounds);
await prisma.user.upsert({
  where: { email: systemEmail },
  update: { canConnect: false },
  create: {
    email: systemEmail,
    username: systemUsername,
    password: systemPassword,
    role: "USER",
    canConnect: false,
  },
});

const user = await prisma.user.upsert({
  where: { email: "dev@va.eu" },
  update: {}, 
  create: {
    email: "dev@va.eu",
    username: "dev",
    password: hashedPassword, 
    role: "ADMIN",
  },
});

// Utilisateur de test pour le développement
if (process.env.NODE_ENV === "development") {
  const testPassword = await bcrypt.hash("password123", saltRounds);
  await prisma.user.upsert({
    where: { email: "test@va.eu" },
    update: {},
    create: {
      email: "test@va.eu",
      username: "testuser",
      password: testPassword,
      role: "USER",
    },
  });
}

   for (const albumData of datas.albums) {
   
    const format = await prisma.format.findUnique({
      where: { name: albumData.formatName },
    });

  
    const genre = await prisma.genre.findUnique({
      where: { name: albumData.genreName },
    });

    if (!format) {
      console.warn(
        `⚠️ Format "${albumData.formatName}" non trouvé pour l'album ${albumData.title}. Skip.`,
      );
      continue;
    }

    // Recherche de l'album existant pour cet utilisateur
    const existingAlbum = await prisma.album.findFirst({
      where: {
        title: albumData.title,
        artists: { some: { name: albumData.artist } },
        userId: user.id
      }
    });

    if (existingAlbum) {
      await prisma.album.update({
        where: { id: existingAlbum.id },
        data: {
          releaseDate: albumData.releaseDate,
          trackCount: albumData.trackCount,
          coverUrl: albumData.coverURL,
          formatId: format.id,
          genres: {
            set: genre ? [{ id: genre.id }] : [],
          },
        },
      });
    } else {
      await prisma.album.create({
        data: {
          title: albumData.title,
          artists: { connectOrCreate: albumData.artist.split(",").map((n) => n.trim()).filter(Boolean).map((name) => ({ where: { name }, create: { name } })) },
          releaseDate: albumData.releaseDate,
          trackCount: albumData.trackCount,
          coverUrl: albumData.coverURL,
          userId: user.id,
          formatId: format.id,
          genres: {
            connect: genre ? [{ id: genre.id }] : [],
          },
        },
      });
    }
  }
};

seedDB()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
