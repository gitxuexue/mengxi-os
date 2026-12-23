import { build } from "vite";
import { cp, mkdir, rm, copyFile, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { layout, toCompatibility } from "./layout.mjs";

const web = fileURLToPath(new URL("..", import.meta.url));
const source = path.join(web, "src");
const docs = path.join(web, "..", "docs");
const compiled = path.join(web, ".build");
await build({ configFile: path.join(web, "vite.config.ts") });
const generated = path.join(docs, "assets", "v4");
await rm(generated, { recursive: true, force: true });
await mkdir(generated, { recursive: true });
await cp(path.join(compiled, "assets", "v4"), generated, { recursive: true });
await copyFile(
  path.join(compiled, "index.html"),
  path.join(docs, "index.html"),
);
if (!process.argv.includes("--bundle-only")) {
  for (const [filename, module] of Object.entries(layout)) {
    const body = await readFile(path.join(source, module), "utf8");
    await writeFile(path.join(docs, filename), toCompatibility(filename, body));
  }
}
console.log(
  "Published the Vite app and stable source-module compatibility paths to docs/.",
);
