import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createSearchRows,
  searchAcross,
} from "../src/search/command-palette.js";
const fixture = {
  catalog: {
    entries: [
      {
        id: "MX309",
        title: "毕昇的活字",
        title_en: "Movable type",
        entity_ids: ["person-14"],
        category: "技艺",
      },
      {
        id: "MX125",
        title: "苏轼的逸闻",
        title_en: "A story of Su Shi",
        category: "人事",
      },
    ],
    entities: [{ id: "person-14", name: "毕昇", aliases: ["毕升"] }],
    labs: [
      {
        id: "printing",
        title: "活版印刷：重复利用",
        description: "宋代的印刷",
        entries: ["MX309"],
      },
    ],
  },
  chronicles: {
    articles: [
      {
        slug: "shen-kuo",
        title_zh: "万物为邻",
        title_en: "Neighbours to all things",
        figure_id: "shen",
        figure_name_zh: "沈括",
        figure_name_en: "Shen Kuo",
        related_entries: ["MX309"],
        related_people: ["bi"],
      },
      {
        slug: "su-story",
        title_zh: "江上的清风",
        title_en: "A breeze on the river",
        figure_id: "su",
        related_people: ["su"],
      },
    ],
  },
  people: {
    people: [
      { id: "shen", name: { zh: "沈括", en: "Shen Kuo" }, entries: [] },
      { id: "bi", name: { zh: "毕昇", en: "Bi Sheng" }, entries: ["MX309"] },
      { id: "su", name: { zh: "苏轼", en: "Su Shi" }, entries: ["MX125"] },
    ],
  },
  museum: {
    treasures: [
      {
        id: "bamboo",
        title: { zh: "竹石图", en: "Bamboo and stone" },
        artist: { zh: "苏轼", en: "Su Shi" },
      },
    ],
  },
  timeline: {
    events: [
      {
        id: "t1",
        year: 1037,
        title: { zh: "苏轼出生", en: "Birth of Su Shi" },
      },
    ],
  },
  locale: {
    categories: { 技艺: "Crafts" },
    labs: {
      printing: {
        title: "Movable type: reuse",
        description: "Compare printing runs.",
      },
    },
  },
};
const flatten = (results) =>
  results.flatMap((s) => s.rows.map((r) => [r.kind, r.id]));
describe("metadata-only cross-gallery search", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("finds the exact source, workshop and linked Chronicle independently when querying 活字", () => {
    const rows = createSearchRows(fixture, "zh");
    expect(flatten(searchAcross(rows, "活字"))).toEqual([
      ["chronicle", "shen-kuo"],
      ["entry", "MX309"],
      ["lab", "printing"],
    ]);
    expect(flatten(searchAcross(rows, "ｍｘ３０９"))).toEqual([
      ["chronicle", "shen-kuo"],
      ["entry", "MX309"],
      ["lab", "printing"],
    ]);
  });
  it("finds linked people, essays, objects and chronology in either language; English display is translated", () => {
    const rows = createSearchRows(fixture, "en");
    for (const term of ["苏轼", "su shi", "Su   Shi"])
      expect(flatten(searchAcross(rows, term))).toEqual([
        ["chronicle", "su-story"],
        ["person", "su"],
        ["entry", "MX125"],
        ["artifact", "bamboo"],
        ["timeline", "t1"],
      ]);
    const lab = searchAcross(rows, "movable type").find((x) => x.kind === "lab")
      .rows[0];
    expect(lab.title).toBe("Movable type: reuse");
    expect(lab.summary).toBe("Compare printing runs.");
  });
  it("limits each group, accepts only well-formed metadata IDs and does not access learning storage", () => {
    const storage = { setItem: vi.fn(), getItem: vi.fn(), clear: vi.fn() };
    vi.stubGlobal("localStorage", storage);
    const rows = createSearchRows(
      {
        ...fixture,
        catalog: {
          ...fixture.catalog,
          entries: [
            ...fixture.catalog.entries,
            { id: "../bad", title: "活字", title_en: "Unsupported path" },
            ...Array.from({ length: 8 }, (_, i) => ({
              id: "MX50" + i,
              title: "活字" + i,
              title_en: "Movable type",
              category: "技艺",
            })),
          ],
        },
      },
      "zh",
    );
    expect(
      searchAcross(rows, "活字", 3).find((g) => g.kind === "entry").rows,
    ).toHaveLength(3);
    expect(flatten(searchAcross(rows, "Unsupported path"))).toEqual([]);
    expect(searchAcross(rows, "xyzzy")).toEqual([]);
    expect(searchAcross(rows, "")).toEqual([]);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.getItem).not.toHaveBeenCalled();
  });
  it("allows partial read-only datasets without hiding existing results", () => {
    expect(
      flatten(
        searchAcross(
          createSearchRows({ people: fixture.people }, "zh"),
          "苏轼",
        ),
      ),
    ).toEqual([["person", "su"]]);
  });
});
