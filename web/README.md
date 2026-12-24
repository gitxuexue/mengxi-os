# Frontend development

The maintained modules live in `src/`:

- `journey/`: guided learning state, progression rules and legacy campaign API.
- `panorama/`: the seven realms and free exploration.
- `labs/`: numerical models, canvas diagrams and Web Audio.
- `share/`: local card rendering and PNG export.
- `styles/`: responsive Song-inspired visual design.

Use Node 24 and the committed lockfile:

```sh
npm ci
npm test
npm run build
```

The build writes a content-hashed application shell and on-demand route
modules to `../docs/assets/v4/`, the static HTML entry to
`../docs/index.html`, and the unbundled
compatibility modules and styles to their historical flat URLs in
`../docs/`. Edit modules in `src/`, not these generated files.
The separately versioned datasets and visual assets in `../docs/data`
and `../docs/assets` remain independent of the frontend bundler.

Run `npm run dev` to build and serve the exact GitHub Pages output
locally at `http://localhost:8765/`.
