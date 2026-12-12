/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// BASE: subpasta onde o app é publicado. No GitHub Pages é "/TiuTiu/app/" (ver .github/workflows/pages.yml);
// localmente, na Vercel/Netlify e em domínio próprio, "/". Os caminhos do manifesto são relativos a ela.
export default defineConfig({
  base: process.env.BASE ?? "/",
  server: { port: 5228, strictPort: true },
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "apple-touch-icon.png"],
      manifest: {
        name: "TIU 26 — Petshop & Clínica",
        short_name: "TIU 26",
        description: "Agende banho, tosa e consultas e acompanhe o seu pet.",
        lang: "pt-BR",
        start_url: "./",
        scope: "./",
        display: "standalone",
        orientation: "portrait",
        background_color: "#f8eee8",
        theme_color: "#ff5400",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
    }),
  ],
  test: { testTimeout: 30000 },
});
