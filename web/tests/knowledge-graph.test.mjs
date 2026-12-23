import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  camera,
  zoomAt,
  focusCamera,
  networkCoordinates,
  relationshipDepths,
} from "../src/panorama/knowledge-graph.mjs";

const { people, relations, groups } = JSON.parse(
  readFileSync(
    new URL("../../docs/data/song-people.json", import.meta.url),
    "utf8",
  ),
);
describe("knowledge constellation model", () => {
  it("reconstructs only real graph edges and distances", () => {
    const depths = relationshipDepths(people, relations, "shen");
    expect(depths.get("shen")).toBe(0);
    expect(depths.get("bi")).toBe(1);
    expect(
      [...depths.entries()].every(
        ([id, d]) => people.some((person) => person.id === id) && d >= 0,
      ),
    ).toBe(true);
    expect(relationshipDepths(people, relations, "unknown").size).toBe(0);
  });
  it("positions all 133 nodes deterministically inside the logical viewport", () => {
    const a = networkCoordinates(people, relations, groups),
      b = networkCoordinates(people, relations, groups);
    expect(a.size).toBe(133);
    expect(a).toEqual(b);
    let interior = 0;
    for (const [x, y] of a.values()) {
      if (x > 35 && x < 685 && y > 36 && y < 444) interior++;

      expect(x >= 23 && x <= 697 && y >= 24 && y <= 456).toBe(true);
    }
    expect(interior).toBeGreaterThan(125);
  });
  it("clamps camera zoom and translates around the selected anchor", () => {
    const view = zoomAt(camera(), 2, 360, 240);
    expect(view).toEqual({ scale: 2, x: -360, y: -240 });
    expect(camera(100, 1e6, -1e6)).toEqual({ scale: 4, x: 35, y: -1475 });
    expect(zoomAt(view, 1)).toEqual(camera());
    const coords = networkCoordinates(people, relations, groups),
      focus = focusCamera(coords, "shen", ["shen", "bi"]);
    expect(focus.scale).toBeGreaterThanOrEqual(1.45);
    expect(focus.scale).toBeLessThanOrEqual(3.3);
  });
});

describe("focused graph pages and exact hit geometry", () => {
  it("shows every selected level through deterministic pages and only true paths", async () => {
    const { focusNetwork, boundedNode, wrapNetworkName } =
      await import("../src/panorama/knowledge-graph.mjs");
    const depths = relationshipDepths(people, relations, "wang");
    for (const mobile of [false, true])
      for (const level of [1, 2, 3]) {
        const all = new Set();
        const first = focusNetwork(people, relations, "wang", level, 0, mobile);
        for (let i = 0; i < first.pages; i++) {
          const page = focusNetwork(
            people,
            relations,
            "wang",
            level,
            i,
            mobile,
          );
          expect(page.coords.has("wang")).toBe(true);
          expect(page).toEqual(
            focusNetwork(people, relations, "wang", level, i, mobile),
          );
          for (const id of page.selected) {
            expect(all.has(id)).toBe(false);
            all.add(id);
            expect(depths.get(id)).toBe(level);
            for (let p = id; p !== "wang"; p = page.parents.get(p)) {
              expect(page.coords.has(p)).toBe(true);
              expect(
                relations.some(
                  (e) =>
                    (e.from === p && e.to === page.parents.get(p)) ||
                    (e.to === p && e.from === page.parents.get(p)),
                ),
              ).toBe(true);
            }
          }
          const entries = [...page.coords];
          for (let a = 0; a < entries.length; a++)
            for (let b = a + 1; b < entries.length; b++) {
              const [, p] = entries[a],
                [, q] = entries[b];
              expect(
                Math.abs(p[0] - q[0]) >= page.card.width ||
                  Math.abs(p[1] - q[1]) >= page.card.height,
              ).toBe(true);
            }
          const other = entries.find(([id]) => id !== "wang")?.[1];
          if (other)
            expect(
              boundedNode(
                page.coords,
                "wang",
                other,
                page.width,
                page.height,
                page.card,
              ),
            ).toBe(null);
        }
        expect(all).toEqual(
          new Set([...depths].filter(([, d]) => d === level).map(([id]) => id)),
        );
      }
    expect(wrapNetworkName("Zhao Xian (Emperor Gong)", 16).join(" ")).toBe(
      "Zhao Xian (Emperor Gong)",
    );
    expect(
      focusNetwork(people, relations, "lv_huiqing", 1, 0, false).coords.size,
    ).toBe(2);
  });
});
