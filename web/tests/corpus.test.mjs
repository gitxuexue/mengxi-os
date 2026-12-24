import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { createCorpusLoader } from "../src/journey/corpus.mjs";
import * as J from "../src/journey/journey-core.mjs";

const read = (name) => JSON.parse(readFileSync(new URL(
  (["catalog", "journey-questions"].includes(name) ? "../../data/generated/" : "../../docs/data/") +
  name + ".json", import.meta.url), "utf8"));

describe("metadata and language-on-demand corpus", () => {
  it("retains each exact offline original in its curriculum volume, source anchor and title", async () => {
    const catalog = read("catalog"), zh = read("vernacular"), en = read("english");
    const source = J.buildJourneyStructure(catalog, zh, en);
    const calls = [];
    const loader = createCorpusLoader(async (name) => (calls.push(name), read(name)));
    const model = await loader.loadCatalog();
    const originals = await loader.loadAllOriginals();
    expect(model.entries).toHaveLength(619);
    expect(Object.keys(originals)).toHaveLength(619);
    for (const meta of model.entries) {
      const full = source.entries[meta.id];
      expect(meta.originalVolume).toBe(J.questionVolume(source, meta.id));
      expect(meta.source_url).toBe(full.source_url);
      expect(meta.entity_ids).toEqual(full.entities.map(x => x.id));
      expect(meta.related).toEqual(full.related.map(x => x.id));
      expect(meta.title).toBe(zh[meta.id].title);
      expect(meta.title_en).toBe(en[meta.id].title);
      expect(meta).not.toHaveProperty("text");
      expect(originals[meta.id]).toBe(full.text);
    }
    expect(calls).toHaveLength(9);
  });

  it("isolates active languages, deduplicates current volume, hydrates the stable counterpart and grades English-only", async () => {
    const calls=[];
    const loader=createCorpusLoader(async name=>(calls.push(name), read(name)));
    const first=await loader.loadCorpus("en");
    expect(calls.sort()).toEqual(["catalog-meta","english","locale-en"]);
    expect(Object.keys(first.readings.zh)).toHaveLength(0);
    const course=J.buildJourneyStructure(first.catalog, first.readings.zh, first.readings.en);
    const s=J.markRead(J.createJourney(),course);
    const step=J.nextStep(s,course);
    const bank=read("journey-questions-v1");
    J.installQuestionShard(course,1,bank);
    const q=J.getQuestion(step,course,"en");
    expect(q.explanation).toBe(first.readings.en[step.entryId].text);
    expect(J.answerStep(s,course,q.answerId)).not.toEqual(s);
    const ids=J.questionEntries(course,1);
    const [a,b] = await Promise.all([loader.loadOriginal(ids[0]),loader.loadOriginal(ids[1])]);
    expect(a).toBe(read("original-v1")[ids[0]]);
    expect(b).toBe(read("original-v1")[ids[1]]);
    expect(calls.filter(x=>x.startsWith("original"))).toEqual(["original-v1"]);
    const second=await loader.loadCorpus("zh");
    expect(first.catalog).toBe(second.catalog);
    expect(first.readings).toBe(second.readings);
    expect(course.readings.zh[ids[0]].title).toBe(read("vernacular")[ids[0]].title);
    expect(calls.filter(x=>x==="vernacular")).toHaveLength(1);
    await loader.loadCorpus("en");
    expect(calls.filter(x=>x==="english")).toHaveLength(1);
    expect(calls.filter(x=>x==="locale-en")).toHaveLength(1);
  });

  it("rejects incomplete language and original shard without partial state, then retries", async () => {
    let attempts=0, zhAttempts=0;
    const loader=createCorpusLoader(async name=>{
      if(name==="original-v1" && ++attempts===1) return { MX001:"not complete" };
      if(name==="vernacular" && ++zhAttempts===1) return {};
      return read(name);
    });
    await expect(loader.loadCorpus("zh")).rejects.toThrow(/Incomplete reading/);
    const {readings}=await loader.loadCorpus("en");
    expect(Object.keys(readings.zh)).toHaveLength(0);
    await expect(loader.loadOriginal("MX001")).rejects.toThrow(/Incomplete original/);
    expect(loader.peekOriginal("MX001")).toBeUndefined();
    await loader.loadCorpus("zh");
    expect(readings.zh.MX001).toEqual(read("vernacular").MX001);
    expect(await loader.loadOriginal("MX001")).toBe(read("original-v1").MX001);
  });
});
