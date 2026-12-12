import { defineConfig } from "vite";

// BASE: subpasta onde o site é publicado. No GitHub Pages é "/TiuTiu/" (ver .github/workflows/pages.yml);
// localmente e em domínio próprio, "/".
export default defineConfig({
  base: process.env.BASE ?? "/",
});
