import { build } from "vite";
import { cp, mkdir, rm, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { layout, toCompatibility } from "./layout.mjs";
import { buildQuestionShards } from "./question-shards.mjs";

const web = fileURLToPath(new URL("..", import.meta.url));
const source = path.join(web, "src");
const docs = path.join(web, "..", "docs");
const compiled = path.join(web, ".build");
// Every development release has its own local progress namespace.
const { version } = JSON.parse(
  await readFile(path.join(web, "package.json"), "utf8"),
);
if (!/^\d+\.\d+\.\d+(?:[-+][\w.-]+)?$/.test(version))
  throw Error("Invalid release version");
await writeFile(
  path.join(source, "journey", "journey-release.mjs"),
  "// Generated from web/package.json by npm run build.\nexport const RELEASE = " +
    JSON.stringify(version) +
    ";\n",
);
await buildQuestionShards(path.join(docs, "data"));
const chronicleBuild = spawnSync(
  process.env.PYTHON || (process.platform === "win32" ? "python" : "python3"),
  [path.join(web, "..", "scripts", "build_chronicles.py")],
  { cwd: path.join(web, ".."), stdio: "inherit" },
);
if (chronicleBuild.error || chronicleBuild.status !== 0)
  throw chronicleBuild.error || Error("Chronicles compilation failed");
await build({ configFile: path.join(web, "vite.config.ts") });
const generated = path.join(docs, "assets", "v4");
await rm(generated, { recursive: true, force: true });
await mkdir(generated, { recursive: true });
await cp(path.join(compiled, "assets", "v4"), generated, { recursive: true });
// Publish the pinned force engine as an independent local ESM module for
// the historical unbundled graph path. The main application bundles it too.
await build({
  configFile: false,
  root: web,
  publicDir: false,
  build: {
    target: "es2022",
    outDir: generated,
    emptyOutDir: false,
    minify: true,
    lib: {
      entry: fileURLToPath(import.meta.resolve("d3-force")),
      formats: ["es"],
      fileName: () => "d3-force.mjs",
    },
  },
});
const forcePackages = ["d3-force", "d3-dispatch", "d3-quadtree", "d3-timer"];
let forceNotices = "D3 force engine — bundled third-party license notices\n\n";
for (const name of forcePackages) {
  const base = path.join(web, "node_modules", name);
  const info = JSON.parse(
    await readFile(path.join(base, "package.json"), "utf8"),
  );
  forceNotices +=
    name +
    " " +
    info.version +
    " (" +
    info.license +
    ")\n" +
    "=".repeat(52) +
    "\n" +
    (await readFile(path.join(base, "LICENSE"), "utf8")).trimEnd() +
    "\n\n";
}
await writeFile(
  path.join(docs, "assets", "d3-force-notices.txt"),
  forceNotices.trimEnd() + "\n",
);
// Keep stable offline/public paths while making each browser request refer
// to the exact released application and stylesheet bytes. In particular a
// browser must never mix the new app with an older cached theme overlay.
let page = await readFile(path.join(compiled, "index.html"), "utf8");
for (const [name, file] of [
  ["assets/v4/app.js", path.join(generated, "app.js")],
  ...["tokens.css", "base.css", "components.css", "chronicles.css", "chronicles-graph.css"].map((name) => [
    name, path.join(source, "styles", name),
  ]),
]) {
  const digest = createHash("sha256")
    .update(await readFile(file)).digest("hex").slice(0, 12);
  const original = '"./' + name + '"';
  if (!page.includes(original)) throw Error("Missing published entry " + name);
  page = page.replace(original, '"./' + name + "?v=" + version + "-" + digest + '"');
}
await writeFile(path.join(docs, "index.html"), page);
// V5 has a single token-driven stylesheet system. Do not leave obsolete
// generated overlays in a reused static publication directory.
for (const retiredStyle of [
  "journey.css",
  "experience.css",
  "panorama.css",
  "song-v4.css",
  "song-scroll.css",
  "labs-v4.css",
]) {
  await rm(path.join(docs, retiredStyle), { force: true });
}
if (!process.argv.includes("--bundle-only")) {
  for (const [filename, module] of Object.entries(layout)) {
    const body = await readFile(path.join(source, module), "utf8");
    await writeFile(path.join(docs, filename), toCompatibility(filename, body));
  }
}
console.log(
  "Published the Vite app and stable source-module compatibility paths to docs/.",
);
