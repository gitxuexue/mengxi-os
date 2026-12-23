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
