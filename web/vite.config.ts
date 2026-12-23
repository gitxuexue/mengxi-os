import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const web = dirname(fileURLToPath(import.meta.url));
export default defineConfig({
  root: resolve(web, "src"),
  base: "./",
  publicDir: false,
  build: {
    outDir: resolve(web, ".build"),
    emptyOutDir: true,
    target: "es2022",
    assetsDir: "assets/v4",
    sourcemap: false,
    rollupOptions: {
      output: {
        entryFileNames: "assets/v4/app.js",
        chunkFileNames: "assets/v4/[name]-[hash].js",
        assetFileNames: "assets/v4/[name]-[hash][extname]",
      },
      onwarn(warning, warn) {
        if (warning.code === "MODULE_LEVEL_DIRECTIVE") return;
        warn(warning);
      },
    },
  },
  // Assets/data stay offline, stable and unhashed for historical URLs and SDK.
  plugins: [
    {
      name: "dreampool-stable-page-assets",
      transformIndexHtml: {
        order: "post",
        handler() {
          return [
            {
              tag: "link",
              attrs: {
                rel: "icon",
                href: "./assets/illustrations/brand-favicon.png",
                type: "image/png",
              },
              injectTo: "head",
            },
            {
              tag: "link",
              attrs: {
                rel: "preload",
                href: "./assets/song-world-hero.webp",
                as: "image",
                fetchpriority: "high",
              },
              injectTo: "head",
            },
            {
              tag: "link",
              attrs: { rel: "stylesheet", href: "./journey.css" },
              injectTo: "head",
            },
            {
              tag: "link",
              attrs: { rel: "stylesheet", href: "./experience.css" },
              injectTo: "head",
            },
            {
              tag: "link",
              attrs: { rel: "stylesheet", href: "./song-v4.css" },
              injectTo: "head",
            },
            {
              tag: "link",
              attrs: { rel: "stylesheet", href: "./song-scroll.css" },
              injectTo: "head",
            },
          ];
        },
      },
    },
  ],
  test: { include: [resolve(web, "tests/**/*.test.mjs")] },
});
