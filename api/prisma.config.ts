import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Optionnel : requis uniquement pour les commandes migration/introspection.
    url: process.env.POSTGRES_URL,
  },
});
