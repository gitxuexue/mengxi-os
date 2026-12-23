import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { layout, toCanonical, toCompatibility } from "../scripts/layout.mjs";
import {
  buildJourney,
  createJourney,
  nextStep,
  markRead,
  NEW_LABS,
} from "../src/journey/journey-core.mjs";
import { computeLab, exactWeiQi } from "../src/labs/lab-engine.js";

const read = (file) =>
  JSON.parse(
    readFileSync(
      new URL("../../docs/data/" + file + ".json", import.meta.url),
      "utf8",
    ),
  );

describe("source publication", () => {
  for (const [flat, module] of Object.entries(layout)) {
    it(`preserves imports at ${flat}`, () => {
      const body = readFileSync(
        new URL("../src/" + module, import.meta.url),
        "utf8",
      );
      expect(toCanonical(flat, toCompatibility(flat, body))).toBe(body);
    });
  }
});

describe("canonical unbundled modules", () => {
  const catalog = read("catalog");
  it("builds the complete 619-entry course and requires first reading", () => {
    const course = buildJourney(
      catalog,
      read("vernacular"),
      read("english"),
      read("journey-questions"),
    );
    const state = createJourney();
    expect(nextStep(state, course).entryId).toBe("MX001");
    expect(nextStep(markRead(state, course), course).entryId).toBe("MX001");
    expect(NEW_LABS).toHaveLength(4);
  });
  it("evaluates default inputs for each of the 28 workshop definitions", () => {
    expect(catalog.labs).toHaveLength(28);
    for (const lab of catalog.labs) {
      const result = computeLab(
        lab,
        Object.fromEntries(lab.params.map((p) => [p.key, p.default])),
      );
      expect(Object.keys(result).sort()).toEqual(
        lab.outputs.map((o) => o.key).sort(),
      );
      expect(Object.values(result).every(Number.isFinite)).toBe(true);
    }
    expect(exactWeiQi(19)).toBe((3n ** 361n).toString());
  });
});
