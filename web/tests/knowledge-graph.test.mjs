import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  createForceNetwork,
  graphComponents,
  relationshipDepths,
  camera,
  zoomAt,
  focusCamera,
  GRAPH_WIDTH,
  GRAPH_HEIGHT,
} from "../src/panorama/knowledge-graph.mjs";

const { people, relations } = JSON.parse(
  readFileSync(
    new URL("../../docs/data/song-people.json", import.meta.url),
    "utf8",
  ),
);
function overlaps(graph) {
  const nodes = [...graph.coords],
    out = [];
  for (let i = 0; i < nodes.length; i++)
    for (let j = i + 1; j < nodes.length; j++) {
      const [a, p] = nodes[i],
        [b, q] = nodes[j],
        m = graph.metrics.get(a),
        n = graph.metrics.get(b);
      if (
        Math.abs(p[0] - q[0]) < (m.width + n.width) / 2 &&
        Math.abs(p[1] - q[1]) < 52
      )
        out.push([a, b]);
    }
  return out;
}
describe("complete D3 constellation", () => {
  it("uses exactly the real 133 people / 109 edges, preserving isolates", () => {
    expect(people.length).toBe(133);
    expect(relations.length).toBe(109);
    const components = graphComponents(people, relations).groups;
    expect(components.flat().length).toBe(133);
    expect(components.filter((c) => c.length === 1).length).toBe(27);
    const depths = relationshipDepths(people, relations, "wang");
    expect(depths.get("wang")).toBe(0);
    expect(depths.get("lv_huiqing")).toBe(1);
    expect(
      relationshipDepths(people, relations, "lv_huiqing").get("wang"),
    ).toBe(1);
  });
  it("computes all coordinates deterministically and prevents label intersections", () => {
    const a = createForceNetwork(people, relations),
      b = createForceNetwork(people, relations);
    expect(a.coords.size).toBe(133);
    expect(a.coords).toEqual(b.coords);
    expect(overlaps(a)).toEqual([]);
    for (const [id, [x, y]] of a.coords) {
      const m = a.metrics.get(id);
      expect(
        x >= m.width / 2 &&
          x <= GRAPH_WIDTH - m.width / 2 &&
          y > 0 &&
          y < GRAPH_HEIGHT,
      ).toBe(true);
    }
  });
  it("moves real spring-connected neighbors when dragging and resets the exact snapshot", () => {
    const graph = createForceNetwork(people, relations, () => {}, {
      requestFrame: null,
    });
    const initial = new Map([...graph.coords].map(([id, p]) => [id, [...p]]));
    const [x, y] = graph.coords.get("wang");
    graph.startDrag("wang");
    graph.drag("wang", x + 180, y + 100);
    expect(graph.coords.get("wang")).not.toEqual(initial.get("wang"));
    expect(graph.coords.get("lv_huiqing")).not.toEqual(
      initial.get("lv_huiqing"),
    );
    expect(overlaps(graph)).toEqual([]);
    graph.endDrag();
    expect(overlaps(graph)).toEqual([]);
    graph.reset();
    expect(graph.coords).toEqual(initial);
    graph.reset();
    expect(graph.coords).toEqual(initial);
  });
  it("restores a drag-adjusted route snapshot without altering the reset baseline", () => {
    const graph = createForceNetwork(people, relations, () => {}, {
      requestFrame: null,
    });
    const initial = new Map(graph.coords);
    const [x, y] = graph.coords.get("wang");
    graph.startDrag("wang");
    graph.drag("wang", x + 180, y + 100);
    graph.endDrag();
    const moved = new Map(graph.coords);
    expect(moved).not.toEqual(initial);
    graph.reset();
    expect(graph.restore(moved)).toBe(true);
    expect(graph.coords).toEqual(moved);
    const invalid = new Map(moved);
    invalid.set("wang", [NaN, 20]);
    expect(graph.restore(invalid)).toBe(false);
    expect(graph.coords).toEqual(moved);
    graph.reset();
    expect(graph.coords).toEqual(initial);
  });
  it("locates selected people by a camera transform only", () => {
    const graph = createForceNetwork(people, relations),
      initial = new Map(graph.coords);
    const focus = focusCamera(graph.coords, "wang", 5);
    expect(focus.scale).toBe(5);
    expect(graph.coords).toEqual(initial);
    expect(zoomAt(camera(), 2, GRAPH_WIDTH / 2, GRAPH_HEIGHT / 2)).toEqual({
      scale: 2,
      x: -GRAPH_WIDTH / 2,
      y: -GRAPH_HEIGHT / 2,
    });
    expect(camera(100, 1e6, -1e6)).toEqual({
      scale: 6,
      x: 35,
      y: -GRAPH_HEIGHT * 5 - 35,
    });
  });
});
