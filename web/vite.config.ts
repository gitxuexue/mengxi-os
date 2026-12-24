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
        // All dynamic chunks reference this exact hashed ESM URL. Do not
        // append a query to the HTML entry: a distinct URL would cause a second
        // shell execution if a lazy chunk imported the unhashed URL.
        entryFileNames: "assets/v4/app-shell-[hash].js",
        chunkFileNames: (chunk) => {
          const names: Record<string,string> = {
            learning: "chunk-journey",
            "song-china": "chunk-song-china",
            essays: "chunk-essays",
            chronicles: "chunk-chronicles",
            "labs-v4": "chunk-labs",
          };
          return "assets/v4/" + (names[chunk.name] || "[name]") + "-[hash].js";
        },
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
              attrs: { rel: "manifest", href: "./manifest.webmanifest" },
              injectTo: "head",
            },
            {
              tag: "link",
              attrs: { rel: "apple-touch-icon", href: "./assets/pwa/seal-192.png" },
              injectTo: "head",
            },
            {
              tag: "link",
              attrs: { rel: "stylesheet", href: "./tokens.css" },
              injectTo: "head",
            },
            {
              tag: "link",
              attrs: { rel: "stylesheet", href: "./base.css" },
              injectTo: "head",
            },
            ...["shell-home.css"].map(href => ({
              tag: "link",
              attrs: { rel: "stylesheet", href: "./" + href },
              injectTo: "head",
            } as const)),
          ];
        },
      },
    },
  ],
  test: { include: [resolve(web, "tests/**/*.test.mjs")] },
});
