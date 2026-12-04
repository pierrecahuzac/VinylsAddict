import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.ico", "apple-touch-icon-180x180.png", "logo.svg"],
      manifest: {
        name: "Vinyls Addict",
        short_name: "VA",
        description: "Gérez votre collection de vinyles simplement.",
        theme_color: "#ffffff",
        background_color: "#ffffff",
        display: "standalone",
        icons: [
          {
            src: "pwa-64x64.png",
            sizes: "64x64",
            type: "image/png",
          },
          {
            src: "pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "maskable-icon-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
    }),
  ],
  server: {
    host: "0.0.0.0",
    port: 55173,
    strictPort: true,
    allowedHosts: [
      ".tail2fc6b2.ts.net",
      "app.partagetacollection.eu",
      "www.partagetacollection.eu",
    ],
    proxy: {
      "/api": {
        target: process.env.API_PROXY_TARGET || "http://localhost:33000",
        changeOrigin: true,
      },
    },
  },
  preview: {
    port: 55173,
    strictPort: true,
    allowedHosts: [
      "localhost",
      "127.0.0.1",
      "app.partagetacollection.eu",
      "www.partagetacollection.eu",
    ],
  },
});
