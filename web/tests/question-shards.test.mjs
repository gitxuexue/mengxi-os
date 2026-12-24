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
const shard = (volume) => read("journey-questions-v" + volume);

describe("lazy eight-volume bank", () => {
  it("mirrors the exact complete bank, one volume per chapter", () => {
    const course = build();
    const merged = {};
    for (let i = 1; i <= 8; i++) {
      const records = shard(i);
      expect(Object.keys(records)).toEqual(J.questionEntries(course, i));
      expect(
        Object.keys(records).every((id) => !Object.hasOwn(merged, id)),
      ).toBe(true);
      Object.assign(merged, records);
      expect(
        bytes("journey-questions-v" + i).length /
          bytes("journey-questions").length,
      ).toBeLessThan(0.2);
    }
    expect(merged).toEqual(bank);
    expect(Object.keys(merged)).toHaveLength(619);
    expect(Object.keys(course.questionBank)).toHaveLength(0);
  });

  it("retains the identical curriculum and questions, including all 80 interleaved final tasks", async () => {
    const complete = J.buildJourney(catalog, zh, en, bank);
    const course = build(),
      calls = [],
      loader = J.createQuestionLoader(course, async (i) => {
        calls.push(i);
        return shard(i);
      });
    expect(course.steps).toEqual(complete.steps);
    expect(J.restoreJourney(J.createJourney(), course)).toEqual(
      J.createJourney(),
    );
    const quizzes = course.steps.filter((step) => step.kind === "quiz");
    expect(quizzes).toHaveLength(1937);
    expect(quizzes.filter((step) => step.mode === "final")).toHaveLength(80);
    for (const step of quizzes) {
      await loader.load(step.entryId);
      for (const lang of ["zh", "en"]) {
        expect(J.getQuestion(step, course, lang)).toEqual(
          J.getQuestion(step, complete, lang),
        );
      }
    }
    expect(calls).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    // The visible chapter stays on the last volume during the final exam,
    // but the actual question data comes from the entry's own chapter.
    expect(
      quizzes
        .filter((step) => step.mode === "final")
        .slice(0, 8)
        .map((step) => J.questionVolume(course, step.entryId)),
    ).toEqual(calls);
  });

  it("deduplicates in-flight requests, validates every record before install, retries safely", async () => {
    const course = build(),
      entries = J.questionEntries(course, 1),
      calls = [];
    let resolveCurrent;
    const loader = J.createQuestionLoader(course, (volume) => {
      calls.push(volume);
      return new Promise((resolve) => {
        resolveCurrent = resolve;
      });
    });
    expect(loader.status(entries[0])).toBe("idle");
    const first = loader.load(entries[0]);
    expect(loader.status(entries[0])).toBe("loading");
    expect(loader.load(entries[1])).toBe(first);
    await Promise.resolve();
    const malformed = shard(1);
    delete malformed[entries.at(-1)];
    resolveCurrent(malformed);
    await expect(first).rejects.toThrow("Incomplete bilingual question volume");
    expect(loader.status(entries[0])).toBe("error");
    expect(Object.keys(course.questionBank)).toHaveLength(0);
    const retry = loader.load(entries[0]);
    await Promise.resolve();
    resolveCurrent(shard(1));
    await retry;
    expect(loader.status(entries[1])).toBe("ready");
    await loader.load(entries[1]);
    expect(calls).toEqual([1, 1]);
    expect(Object.keys(course.questionBank)).toHaveLength(entries.length);
  });

  it("completes different pending volumes out of order without overwriting each other", async () => {
    const course = build(),
      resolvers = {},
      loader = J.createQuestionLoader(
        course,
        (volume) =>
          new Promise((resolve) => {
            resolvers[volume] = resolve;
          }),
      );
    const a = J.questionEntries(course, 1)[0],
      b = J.questionEntries(course, 2)[0];
    const first = loader.load(a),
      second = loader.load(b);
    await Promise.resolve();
    resolvers[2](shard(2));
    await second;
    expect(loader.status(b)).toBe("ready");
    expect(loader.status(a)).toBe("loading");
    expect(course.questionBank[a]).toBeUndefined();
    resolvers[1](shard(1));
    await first;
    expect(course.questionBank[a]).toEqual(bank[a]);
    expect(course.questionBank[b]).toEqual(bank[b]);
  });
});
