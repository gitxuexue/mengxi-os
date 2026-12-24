import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import * as J from "../src/journey/journey-core.mjs";

const bytes = (name) =>
  readFileSync(new URL((["catalog", "journey-questions"].includes(name) ? "../../data/generated/" : "../../docs/data/") + name + ".json", import.meta.url));
const read = (name) => JSON.parse(bytes(name));
const catalog = read("catalog"),
  zh = read("vernacular"),
  en = read("english"),
  bank = read("journey-questions"),
  build = () => J.buildJourneyStructure(catalog, zh, en);
const shard = (volume,language) => read("journey-questions-v" + volume + "-" + language);

describe("lazy language-specific eight-volume bank", () => {
  it("keeps each authored browser variant and choice-source mapping, omitting the other language and duplicate archival fields", () => {
    const course = build();
    for(const lang of ["zh","en"]) {
      const seen=new Set();
      const other = lang==="en"?"zh":"en";
      for(let i=1;i<=8;i++) {
        const records=shard(i,lang);
        expect(Object.keys(records)).toEqual(J.questionEntries(course,i));
        for(const [id,record] of Object.entries(records)) {
          expect(seen.has(id)).toBe(false);
          seen.add(id);
          expect(record.source).toBe(bank[id].source);
          expect(record.type).toBe(bank[id].type);
          expect(record.entryId).toBe(id);
          for(const [mode,variant] of Object.entries(record.variants)) {
            expect(variant[lang]).toEqual(bank[id].variants[mode][lang]);
            expect(variant.choiceEntries).toEqual(bank[id].variants[mode].choiceEntries);
            expect(variant).not.toHaveProperty(other);
          }
        }
        expect(bytes("journey-questions-v"+i+"-"+lang).length/bytes("journey-questions").length).toBeLessThan(0.1);
      }
      expect(seen.size).toBe(619);
    }
    expect(Object.keys(course.questionBank)).toHaveLength(0);
  });

  it("retains the identical curriculum and questions, including all 80 interleaved final tasks", async () => {
    const complete = J.buildJourney(catalog, zh, en, bank);
    const course = build(), calls = [],
      loader = J.createQuestionLoader(course, async (i,lang) => {
        calls.push([i,lang]);
        return shard(i,lang);
      });
    expect(course.steps).toEqual(complete.steps);
    expect(J.restoreJourney(J.createJourney(), course)).toEqual(J.createJourney());
    const quizzes = course.steps.filter((step) => step.kind === "quiz");
    expect(quizzes).toHaveLength(1937);
    expect(quizzes.filter((step) => step.mode === "final")).toHaveLength(80);
    for (const step of quizzes) {
      for (const lang of ["zh", "en"]) {
        await loader.load(step.entryId,lang);
        expect(J.getQuestion(step, course, lang)).toEqual(J.getQuestion(step, complete, lang));
      }
    }
    expect(calls).toEqual(Array.from({length:8},(_,i)=>[[i+1,"zh"],[i+1,"en"]]).flat());
    expect(quizzes.filter(step=>step.mode==="final").slice(0,8).map(step=>J.questionVolume(course,step.entryId))).toEqual([1,2,3,4,5,6,7,8]);
  });

  it("deduplicates in-flight requests per language and retries partial payloads atomically", async () => {
    const course = build(), entries = J.questionEntries(course, 1), calls = [];
    let resolveCurrent;
    const loader = J.createQuestionLoader(course, (volume,lang) => {
      calls.push([volume,lang]);
      return new Promise((resolve) => { resolveCurrent = resolve; });
    });
    expect(loader.status(entries[0],"zh")).toBe("idle");
    const first = loader.load(entries[0],"zh");
    expect(loader.status(entries[0],"zh")).toBe("loading");
    expect(loader.status(entries[0],"en")).toBe("idle");
    expect(loader.load(entries[1],"zh")).toBe(first);
    await Promise.resolve();
    const malformed=shard(1,"zh"); delete malformed[entries.at(-1)];
    resolveCurrent(malformed);
    await expect(first).rejects.toThrow("Incomplete question language volume");
    expect(loader.status(entries[0],"zh")).toBe("error");
    expect(Object.keys(course.questionBank)).toHaveLength(0);
    const retry=loader.load(entries[0],"zh");
    await Promise.resolve(); resolveCurrent(shard(1,"zh"));
    await retry;
    expect(loader.status(entries[1],"zh")).toBe("ready");
    await loader.load(entries[1],"zh");
    expect(calls).toEqual([[1,"zh"],[1,"zh"]]);
    expect(Object.keys(course.questionBank)).toHaveLength(entries.length);
  });

  it("completes different volumes and languages out of order and keeps both installed variants", async () => {
    const course=build(), resolvers={},
      loader=J.createQuestionLoader(course,(volume,lang)=>new Promise(resolve=>{resolvers[volume+lang]=resolve;}));
    const a=J.questionEntries(course,1)[0], b=J.questionEntries(course,2)[0];
    const first=loader.load(a,"zh"), second=loader.load(b,"en"), third=loader.load(a,"en");
    await Promise.resolve();
    resolvers["2en"](shard(2,"en")); await second;
    resolvers["1en"](shard(1,"en")); await third;
    expect(loader.status(b,"en")).toBe("ready");
    expect(loader.status(a,"zh")).toBe("loading");
    expect(course.questionBank[a].variants.recall.en).toEqual(bank[a].variants.recall.en);
    expect(course.questionBank[a].variants.recall.zh).toBeUndefined();
    resolvers["1zh"](shard(1,"zh")); await first;
    expect(course.questionBank[a].variants.recall.en).toEqual(bank[a].variants.recall.en);
    expect(course.questionBank[a].variants.recall.zh).toEqual(bank[a].variants.recall.zh);
    expect(course.questionBank[b].variants.recall.en).toEqual(bank[b].variants.recall.en);
  });
});
