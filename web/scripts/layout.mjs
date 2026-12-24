// Public CSS has stable URLs, versioned by its exact content SHA-256. All
// executable application code is published as Vite's content-hashed chunks;
// canonical modules are never copied into the Pages document root.
export const initialStyles = Object.freeze(["tokens.css", "base.css", "shell-home.css"]);
export const deferredStyles = Object.freeze([
  "journey.css", "exhibit-common.css", "song-china.css", "essays.css",
  "chronicles.css", "chronicles-graph.css", "command-palette.css",
]);

// Remove historical source mirrors when rebuilding an existing docs tree.
export const retiredFiles = Object.freeze([
  "journey.js", "journey-release.mjs", "reading-note.js", "journey-core.mjs",
  "campaign-core.mjs", "campaign-labs.mjs", "experience.js", "panorama.js",
  "knowledge-graph.mjs", "song-quick-quiz.mjs", "lab-engine.js", "labs-v4.js",
  "labs-v4-physics.js", "labs-v4-canvas.js", "labs-v4-audio.js",
  "share-card.mjs", "visual-palette.mjs", "chronicles.js", "style-loader.mjs",
  "style-assets.mjs", "learning.js", "corpus.mjs", "command-palette.js",
  "chronicles-data.mjs", "components.css", "experience.css", "song-v4.css",
  "song-scroll.css", "labs-v4.css", "panorama.css", "assets/scroll.svg",
]);
