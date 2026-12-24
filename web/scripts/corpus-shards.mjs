// Keep the complete generated catalog for offline SDK and corpus export.
// The site receives compact metadata and exact original-text chapter shards.
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildJourneyStructure, questionEntries, questionVolume } from "../src/journey/journey-core.mjs";

export async function buildCorpusShards(dataDir) {
  const read = async (name, dir = dataDir) =>
    JSON.parse(await readFile(join(dir, name + ".json"), "utf8"));
  const [catalog, zh, en] = await Promise.all([
    read("catalog", join(dataDir, "../../data/generated")),
    read("vernacular"),
    read("english"),
  ]);
  const course = buildJourneyStructure(catalog, zh, en);
  const volumes = {};
  for (let volume = 1; volume <= 8; volume++) {
    const shard = {}, zhShard = {}, enShard = {};
    for (const id of questionEntries(course, volume)) {
      const e = course.entries[id];
      if (typeof e.text !== "string" || !e.text || volumes[id])
        throw Error("Invalid classical-text source");
      volumes[id] = volume;
      shard[id] = e.text;
      zhShard[id] = zh[id];
      enShard[id] = en[id];
    }
    await writeFile(join(dataDir, "original-v" + volume + ".json"),
      JSON.stringify(shard) + "\n");
    for (const [name, rows] of [["vernacular", zhShard], ["english", enShard]]) {
      await writeFile(join(dataDir, name + "-v" + volume + ".json"), JSON.stringify(rows) + "\n");
    }
  }
  if (Object.keys(volumes).length !== 619) throw Error("Incomplete originals");
  const sources = [...new Set(catalog.entries.map((e) => e.source_url))];
  const metadata = {
    version: catalog.version,
    stats: catalog.stats,
    engines: catalog.engines,
    provenance: catalog.provenance,
    sources,
    entities: catalog.entities.map(({id, name, type, aliases}) => ({id, name, type, aliases})),
    labs: catalog.labs,
    entries: catalog.entries.map((e) => ({
      id: e.id,
      section: e.section,
      category: e.category,
      volume: e.volume,
      engine: e.engine,
      section_en: e.section_en,
      source: sources.indexOf(e.source_url),
      title: zh[e.id].title,
      title_en: en[e.id].title,
      entity_ids: e.entities.map(({id}) => id),
      related: e.related.map(({id}) => id),
      originalVolume: volumes[e.id],
    })),
  };
  await writeFile(join(dataDir, "catalog-meta.json"), JSON.stringify(metadata) + "\n");
  // Learning needs navigation/answer-source fields and all workshop records,
  // not the exhibition's relationship graph, titles and display classifications.
  const categories = [...new Set(metadata.entries.map(e => e.category))];
  const engines = [...new Set(course.chapters.map(ch => ch.id))];
  const sections = [...new Set(metadata.entries.map(e => e.section_en))];
  const learning = {
    version: metadata.version, sources, categories, engines, sections, labs: metadata.labs,
    rows: metadata.entries.map((e,i) => {
      if(e.id !== "MX"+String(i+1).padStart(3,"0")) throw Error("Nonsequential learning corpus");
      if(engines.indexOf(e.engine)+1 !== e.originalVolume) throw Error("Invalid learning volume");
      return [categories.indexOf(e.category),engines.indexOf(e.engine),sections.indexOf(e.section_en),e.source];
    }),
  };
  await writeFile(join(dataDir,"catalog-learn.json"),JSON.stringify(learning)+"\n");
}

// Compact, deterministic cursor-to-volume table used only for the direct
// learning route's early preload. Zero means a checkpoint (no reading).
export async function learningPreload(dataDir, version) {
  const model = JSON.parse(await readFile(join(dataDir, "catalog-meta.json"), "utf8"));
  const course = buildJourneyStructure(model, {}, {}, {partial:true});
  const ranges = [];
  for (const [i, step] of course.steps.entries()) {
    const vol = step.entryId ? questionVolume(course, step.entryId) : 0;
    if (!ranges.length || ranges.at(-1)[1] !== vol) ranges.push([i,vol]);
  }
  ranges.push([course.steps.length, 0]);
  return `const volumeRanges=${JSON.stringify(ranges)}; let volume=1;
    try {
      const saved=JSON.parse(localStorage.getItem(${JSON.stringify("mengxi-journey-"+version)})||"null");
      if(saved?.started && saved.state?.release===${JSON.stringify(version)}) {
        const state=saved.state;
        const volumeAt=i=>Number.isInteger(i)&&i>=0?(volumeRanges.findLast(r=>r[0]<=i)?.[1]||0):0;
        volume=volumeAt(state.correction??state.cursor);
        if(!volume && Array.isArray(state.pending) && state.pending.length) volume=volumeAt(state.pending[0]);
      }
    } catch {}
    if(volume)preload("./data/"+(english?"english":"vernacular")+"-v"+volume+".json","fetch");`;
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  await buildCorpusShards(fileURLToPath(new URL("../../docs/data", import.meta.url)));
