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
              attrs: { rel: "stylesheet", href: "./tokens.css" },
              injectTo: "head",
            },
            {
              tag: "link",
              attrs: { rel: "stylesheet", href: "./base.css" },
              injectTo: "head",
            },
            ...["components.css", "chronicles.css", "chronicles-graph.css"].map(href => ({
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
