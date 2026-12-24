# Noto Serif SC (variable) — local reading typeface

This directory vendors the unchanged CSS, WOFF2 files, metadata and SIL Open Font License 1.1 from [@fontsource-variable/noto-serif-sc 5.3.2](https://www.npmjs.com/package/@fontsource-variable/noto-serif-sc/v/5.3.2). It is a separately licensed font, not relicensed under this repository's code license. Upstream typeface: [Noto CJK Serif](https://github.com/notofonts/noto-cjk/tree/main/Serif); the design is shared with Adobe Source Han Serif.

Registry tarball integrity: `sha512-lyLl4QZBve6DaVWpw6kyynjzpZibuStPnBZ8ZTS7DzayI0gTChcFk9LTI3X+ptfELSfHaSd5LMeGUsLZ+kZGIA==`. All 101 font files and their Unicode range stylesheet are unchanged. Readers download only the subsets they use from this site; no request to a third-party font CDN is needed. New manuscripts reuse this complete font package without rebuilding it. CSS is only requested by the long-form Chronicles reader; local system serif is the offline fallback. Versioned directory is immutable.

To upgrade, obtain the explicitly pinned release via npm pack, verify the registry integrity and OFL notice, copy upstream assets unchanged into a new versioned directory, and run the full frontend verification (including typeface rendering and reading layout).
