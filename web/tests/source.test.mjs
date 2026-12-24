import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { initialStyles, deferredStyles, retiredFiles } from "../scripts/layout.mjs";
import {
  buildJourney,
  createJourney,
  nextStep,
  markRead,
  NEW_LABS,
  JOURNEY_RELEASE,
  STORAGE_KEY,
  LAB_STORAGE_KEY,
  restoreJourney,
} from "../src/journey/journey-core.mjs";
import { computeLab, exactWeiQi } from "../src/labs/lab-engine.js";

const read = (file) =>
  JSON.parse(
    readFileSync(
      new URL((["catalog", "journey-questions"].includes(file) ? "../../data/generated/" : "../../docs/data/") + file + ".json", import.meta.url),
      "utf8",
    ),
  );

describe("source publication", () => {
  it("publishes only canonical styles and keeps executable source modules private to the checkout", () => {
    const styles = [...initialStyles, ...deferredStyles];
    expect(new Set(styles).size).toBe(styles.length);
    expect(styles.every(name => name.endsWith(".css"))).toBe(true);
    expect(styles.some(name => retiredFiles.includes(name))).toBe(false);
    for (const name of styles) {
      const original = readFileSync(new URL("../src/styles/" + name, import.meta.url));
      const published = readFileSync(new URL("../../docs/" + name, import.meta.url));
      expect(published.equals(original)).toBe(true);
    }
  });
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
  it("uses the exact package version for independent learning storage", () => {
    const version = JSON.parse(
      readFileSync(new URL("../package.json", import.meta.url), "utf8"),
    ).version;
    expect(JOURNEY_RELEASE).toBe(version);
    expect(STORAGE_KEY).toBe("mengxi-journey-" + version);
    expect(LAB_STORAGE_KEY).toBe("mengxi-lab-values-" + version);
    const course = buildJourney(
      catalog,
      read("vernacular"),
      read("english"),
      read("journey-questions"),
    );
    const fresh = createJourney();
    expect(restoreJourney(fresh, course)).toEqual(fresh);
    expect(
      restoreJourney({ ...fresh, release: "previous-release" }, course),
    ).toBeNull();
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
