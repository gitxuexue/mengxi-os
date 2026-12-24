// Keep the complete generated catalog for offline SDK and corpus export.
// The site receives compact metadata and exact original-text chapter shards.
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildJourneyStructure, questionEntries } from "../src/journey/journey-core.mjs";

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
    const shard = {};
    for (const id of questionEntries(course, volume)) {
      const e = course.entries[id];
      if (typeof e.text !== "string" || !e.text || volumes[id])
        throw Error("Invalid classical-text source");
      volumes[id] = volume;
      shard[id] = e.text;
    }
    await writeFile(join(dataDir, "original-v" + volume + ".json"),
      JSON.stringify(shard) + "\n");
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
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  await buildCorpusShards(fileURLToPath(new URL("../../docs/data", import.meta.url)));
