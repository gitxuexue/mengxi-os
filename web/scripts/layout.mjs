import path from "node:path";

// Author-facing modules have one stable source. The static publication also
// exposes the original flat URLs for existing clients and Node test imports.
export const layout = Object.freeze({
  "journey.js": "journey/journey.js",
  "journey-release.mjs": "journey/journey-release.mjs",
  "reading-note.js": "journey/reading-note.js",
  "journey-core.mjs": "journey/journey-core.mjs",
  "campaign-core.mjs": "journey/campaign-core.mjs",
  "campaign-labs.mjs": "journey/campaign-labs.mjs",
  "experience.js": "panorama/experience.js",
  "panorama.js": "panorama/panorama.js",
  "knowledge-graph.mjs": "panorama/knowledge-graph.mjs",
  "song-quick-quiz.mjs": "panorama/song-quick-quiz.mjs",
  "lab-engine.js": "labs/lab-engine.js",
  "labs-v4.js": "labs/labs-v4.js",
  "labs-v4-physics.js": "labs/labs-v4-physics.js",
  "labs-v4-canvas.js": "labs/labs-v4-canvas.js",
  "labs-v4-audio.js": "labs/labs-v4-audio.js",
  "share-card.mjs": "share/share-card.mjs",
  "visual-palette.mjs": "share/visual-palette.mjs",
  "chronicles.js": "chronicles/chronicles.js",
  "chronicles.css": "styles/chronicles.css",
  "chronicles-graph.css": "styles/chronicles-graph.css",
  "tokens.css": "styles/tokens.css",
  "base.css": "styles/base.css",
  "shell-home.css": "styles/shell-home.css",
  "journey.css": "styles/journey.css",
  "panorama.css": "styles/panorama.css",
  "style-loader.mjs": "styles/style-loader.mjs",
  "style-assets.mjs": "styles/style-assets.mjs",
  "learning.js": "journey/learning.js",
  "corpus.mjs": "journey/corpus.mjs",
  "command-palette.js": "search/command-palette.js",
  "command-palette.css": "styles/command-palette.css",
  "chronicles-data.mjs": "chronicles/chronicles-data.mjs",
});
const reverse = Object.fromEntries(
  Object.entries(layout).map(([file, source]) => [source, file]),
);
export function toCanonical(file, body) {
  if (file === "knowledge-graph.mjs")
    body = body.replace(
      /(['"])\.\/assets\/v4\/d3-force\.mjs\1/g,
      (_, q) => q + "d3-force" + q,
    );
  const base = path.posix.dirname(layout[file]);
  return body.replace(/(['"])(\.\/[^'"\r\n]+)\1/g, (full, q, spec) => {
    const target = layout[spec.slice(2)];
    if (!target) return full;
    let relative = path.posix.relative(base, target);
    if (!relative.startsWith(".")) relative = "./" + relative;
    return q + relative + q;
  });
}
export function toCompatibility(file, body) {
  if (file === "knowledge-graph.mjs")
    body = body.replace(
      /(['"])d3-force\1/g,
      (_, q) => q + "./assets/v4/d3-force.mjs" + q,
    );
  const base = path.posix.dirname(layout[file]);
  return body.replace(/(['"])(\.{1,2}\/[^'"\r\n]+)\1/g, (full, q, spec) => {
    const target = reverse[path.posix.normalize(path.posix.join(base, spec))];
    return target ? q + "./" + target + q : full;
  });
}
