/** Complete, offline D3 force graph and interactive SVG camera. */
import {
  forceSimulation,
  forceLink,
  forceManyBody,
  forceCollide,
  forceX,
  forceY,
} from "./assets/v4/d3-force.mjs";
export const GRAPH_WIDTH = 1750;
export const GRAPH_HEIGHT = 1350;
// Semantic pigments from the active site theme. No hard-coded fallback
// belonging to a previous palette; the map and legend share these tokens.
export const GROUP_COLORS = [
  "var(--accent-lapis)",
  "var(--accent-gold)",
  "var(--accent-plum)",
  "var(--accent-celadon)",
  "var(--accent-ochre)",
  "var(--accent-cinnabar)",
];
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/** Stable breadth-first tree in the source order of the recorded relationships. */
export function relationshipTree(people, relations, root) {
  const adjacent = new Map(people.map(({ id }) => [id, new Set()]));
  for (const { from, to } of relations) {
    if (adjacent.has(from) && adjacent.has(to)) {
      adjacent.get(from).add(to);
      adjacent.get(to).add(from);
    }
  }
  const depths = new Map(),
    parents = new Map();
  if (!adjacent.has(root)) return { depths, parents };
  depths.set(root, 0);
  const queue = [root];
  for (let i = 0; i < queue.length; i++) {
    for (const neighbor of adjacent.get(queue[i])) {
      if (depths.has(neighbor)) continue;
      depths.set(neighbor, depths.get(queue[i]) + 1);
      parents.set(neighbor, queue[i]);
      queue.push(neighbor);
    }
  }
  return { depths, parents };
}
export function relationshipDepths(people, relations, root) {
  return relationshipTree(people, relations, root).depths;
}

/** Stable complete graph geometry: D3 springs, charge, collision and local labels. */
export function graphComponents(people, relations) {
  const adjacency = new Map(people.map((p) => [p.id, []]));
  for (const r of relations) {
    if (adjacency.has(r.from) && adjacency.has(r.to)) {
      adjacency.get(r.from).push(r.to);
      adjacency.get(r.to).push(r.from);
    }
  }
  const visited = new Set(),
    groups = [];
  for (const { id } of people) {
    if (visited.has(id)) continue;
    visited.add(id);
    const queue = [id];
    for (let i = 0; i < queue.length; i++)
      for (const n of adjacency.get(queue[i]))
        if (!visited.has(n)) {
          visited.add(n);
          queue.push(n);
        }
    groups.push(queue);
  }
  return { adjacency, groups: groups.sort((a, b) => b.length - a.length) };
}
const FONT_SIZE = 16;
export function labelWidth(name) {
  return [...String(name || "")].reduce(
    (sum, c) =>
      sum +
      (/[^\x00-\x7F]/u.test(c)
        ? FONT_SIZE
        : /[MW@]/u.test(c)
          ? FONT_SIZE * 0.92
          : /[ilI1.,' ()]/u.test(c)
            ? FONT_SIZE * 0.38
            : FONT_SIZE * 0.67),
    0,
  );
}
export function networkMetrics(people, relations) {
  const degree = new Map(people.map((p) => [p.id, 0]));
  for (const e of relations)
    if (degree.has(e.from) && degree.has(e.to)) {
      degree.set(e.from, degree.get(e.from) + 1);
      degree.set(e.to, degree.get(e.to) + 1);
    }
  return new Map(
    people.map((p) => {
      const count = degree.get(p.id),
        r = 6.5 + Math.min(6, Math.sqrt(count) * 1.55);
      const textWidth = Math.max(
        labelWidth(p.name?.zh),
        labelWidth(p.name?.en),
      );
      return [
        p.id,
        {
          radius: r,
          textWidth,
          width: Math.max(36, textWidth + 16),
          height: 52,
          degree: count,
          labelY: 30,
        },
      ];
    }),
  );
}
function boundedPosition(node, x, y, width, height) {
  return [
    clamp(x, node.metric.width / 2 + 6, width - node.metric.width / 2 - 6),
    clamp(y, 18, height - 39),
  ];
}
function clampNode(node, width, height) {
  const [x, y] = boundedPosition(node, node.x, node.y, width, height);
  if (x !== node.x) node.vx = 0;
  if (y !== node.y) node.vy = 0;
  node.x = x;
  node.y = y;
}
function overlap(a, b, ax = a.x, ay = a.y, bx = b.x, by = b.y) {
  const dx = ax - bx,
    dy = ay - by;
  return {
    dx,
    dy,
    x: (a.metric.width + b.metric.width) / 2 + 5 - Math.abs(dx),
    y: (a.metric.height + b.metric.height) / 2 + 4 - Math.abs(dy),
  };
}
/** Label-aware rectangular collision. Circle radii alone cannot protect names. */
function rectangularCollision() {
  let nodes = [];
  function force() {
    for (let i = 0; i < nodes.length; i++)
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i],
          b = nodes[j],
          o = overlap(a, b, a.x + a.vx, a.y + a.vy, b.x + b.vx, b.y + b.vy);
        if (o.x <= 0 || o.y <= 0) continue;
        const ap = a.fx != null,
          bp = b.fx != null;
        if (ap && bp) continue;
        const sx = o.dx === 0 ? (i < j ? -1 : 1) : Math.sign(o.dx),
          sy = o.dy === 0 ? (i < j ? -1 : 1) : Math.sign(o.dy);
        if (o.x < o.y) {
          if (!ap) a.vx += sx * o.x * (bp ? 0.72 : 0.38);
          if (!bp) b.vx -= sx * o.x * (ap ? 0.72 : 0.38);
        } else {
          if (!ap) a.vy += sy * o.y * (bp ? 0.72 : 0.38);
          if (!bp) b.vy -= sy * o.y * (ap ? 0.72 : 0.38);
        }
      }
  }
  force.initialize = (values) => {
    nodes = values;
  };
  return force;
}
/** Finish small residual collisions in a deterministic bounded projection. */
export function separateLabels(
  nodes,
  width = GRAPH_WIDTH,
  height = GRAPH_HEIGHT,
  passes = 60,
) {
  for (let pass = 0; pass < passes; pass++) {
    let changes = 0;
    for (let i = 0; i < nodes.length; i++)
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i],
          b = nodes[j],
          o = overlap(a, b);
        if (o.x <= 0.025 || o.y <= 0.025) continue;
        const ap = a.fx != null,
          bp = b.fx != null;
        if (ap && bp) continue;
        const sx = o.dx === 0 ? -1 : Math.sign(o.dx),
          sy = o.dy === 0 ? -1 : Math.sign(o.dy);
        if (o.x < o.y) {
          if (!ap) a.x += sx * (o.x + 0.08) * (bp ? 1 : 0.5);
          if (!bp) b.x -= sx * (o.x + 0.08) * (ap ? 1 : 0.5);
        } else {
          if (!ap) a.y += sy * (o.y + 0.08) * (bp ? 1 : 0.5);
          if (!bp) b.y -= sy * (o.y + 0.08) * (ap ? 1 : 0.5);
        }
        clampNode(a, width, height);
        clampNode(b, width, height);
        changes++;
      }
    if (!changes) break;
  }
}
/** Resolve residual congestion without hiding a label or inventing an edge. */
export function repairLabels(
  nodes,
  width = GRAPH_WIDTH,
  height = GRAPH_HEIGHT,
) {
  const ordered = [...nodes].sort(
    (a, b) => Number(b.fx != null) - Number(a.fx != null),
  );
  const placed = [];
  const fits = (node, x, y) =>
    placed.every((other) => {
      const o = overlap(node, other, x, y);
      return o.x <= 0.05 || o.y <= 0.05;
    });
  for (const node of ordered) {
    if (fits(node, node.x, node.y)) {
      placed.push(node);
      continue;
    }
    const [startX, startY] = [node.x, node.y];
    let chosen = null;
    for (let r = 8; r <= Math.hypot(width, height) && !chosen; r += 8) {
      const count = Math.max(12, Math.ceil((2 * Math.PI * r) / 16));
      for (let i = 0; i < count; i++) {
        const a = (i / count) * 2 * Math.PI,
          [x, y] = boundedPosition(
            node,
            startX + Math.cos(a) * r,
            startY + Math.sin(a) * r,
            width,
            height,
          );
        if (fits(node, x, y)) {
          chosen = [x, y];
          break;
        }
      }
    }
    if (chosen) {
      [node.x, node.y] = chosen;
      node.vx = 0;
      node.vy = 0;
    }
    placed.push(node);
  }
}
function deterministicRandom(seed = 0x461238bd) {
  let state = seed >>> 0;
  return () =>
    (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
}
function initialNodes(people, relations, width, height) {
  const { groups } = graphComponents(people, relations),
    metrics = networkMetrics(people, relations);
  const connected = groups.filter((c) => c.length > 1),
    isolates = groups.filter((c) => c.length === 1).flat();
  const anchors = [
    [0.5, 0.43],
    [0.12, 0.25],
    [0.86, 0.24],
    [0.14, 0.7],
    [0.86, 0.72],
    [0.32, 0.79],
    [0.66, 0.79],
  ];
  const result = new Map();
  connected.forEach((ids, i) => {
    const anchor = anchors[i % anchors.length],
      cx = anchor[0] * width,
      cy = anchor[1] * height;
    ids.forEach((id, j) => {
      const angle = j * 2.399963229728653,
        scale = Math.sqrt((j + 0.5) / ids.length),
        large = i === 0;
      const rx = large ? width * 0.31 : 78,
        ry = large ? height * 0.28 : 54;
      result.set(id, {
        id,
        metric: metrics.get(id),
        aX: cx,
        aY: cy,
        anchorStrength: large ? 0.019 : 0.05,
        x: cx + Math.cos(angle) * rx * scale,
        y: cy + Math.sin(angle) * ry * scale,
        vx: 0,
        vy: 0,
        isolated: false,
      });
    });
  });
  // No synthetic relationships: isolates occupy a calm perimeter band.
  const topCount = Math.ceil(isolates.length / 2);
  isolates.forEach((id, i) => {
    const top = i < topCount,
      index = top ? i : i - topCount,
      count = top ? topCount : isolates.length - topCount;
    const cx = ((index + 0.5) * width) / count,
      cy = top ? 54 : height - 65;
    result.set(id, {
      id,
      metric: metrics.get(id),
      aX: cx,
      aY: cy,
      anchorStrength: 0.11,
      x: cx,
      y: cy,
      vx: 0,
      vy: 0,
      isolated: true,
    });
  });
  const nodes = people.map((p) => result.get(p.id));
  nodes.forEach((n) => clampNode(n, width, height));
  return nodes;
}
function simulationFor(nodes, relations) {
  const links = relations.map((r) => ({ source: r.from, target: r.to }));
  return forceSimulation(nodes)
    .stop()
    .randomSource(deterministicRandom())
    .alphaMin(0.001)
    .velocityDecay(0.42)
    .force(
      "links",
      forceLink(links)
        .id((n) => n.id)
        .distance(
          (l) => 115 + (l.source.metric.width + l.target.metric.width) * 0.12,
        )
        .strength(
          (l) =>
            0.13 /
            Math.sqrt(
              Math.max(
                1,
                Math.min(l.source.metric.degree, l.target.metric.degree),
              ),
            ),
        ),
    )
    .force(
      "charge",
      forceManyBody()
        .strength((n) => (n.isolated ? -35 : -185))
        .distanceMin(12)
        .distanceMax(260),
    )
    .force(
      "circle",
      forceCollide((n) => n.metric.radius + 7)
        .strength(0.85)
        .iterations(2),
    )
    .force("labels", rectangularCollision())
    .force(
      "anchor-x",
      forceX((n) => n.aX).strength((n) => n.anchorStrength),
    )
    .force(
      "anchor-y",
      forceY((n) => n.aY).strength((n) => n.anchorStrength),
    );
}
export function createForceNetwork(
  people,
  relations,
  onChange = () => {},
  options = {},
) {
  const width = options.width || GRAPH_WIDTH,
    height = options.height || GRAPH_HEIGHT;
  const nodes = initialNodes(people, relations, width, height);
  const simulation = simulationFor(nodes, relations);
  for (let i = 0; i < 370; i++) {
    simulation.tick();
    for (const n of nodes) clampNode(n, width, height);
  }
  separateLabels(nodes, width, height, 160);
  repairLabels(nodes, width, height);
  const initial = new Map(nodes.map((n) => [n.id, [n.x, n.y]]));
  const coords = new Map(),
    metrics = new Map(nodes.map((n) => [n.id, n.metric])),
    index = new Map(nodes.map((n) => [n.id, n]));
  let pinned = null,
    frame = null,
    ticks = 0;
  const request =
    options.requestFrame ?? globalThis.requestAnimationFrame?.bind(globalThis);
  const cancel =
    options.cancelFrame ?? globalThis.cancelAnimationFrame?.bind(globalThis);
  function publish(notify = true) {
    for (const n of nodes) coords.set(n.id, [n.x, n.y]);
    if (notify) onChange(coords);
  }
  function stopMotion() {
    if (frame != null && cancel) cancel(frame);
    frame = null;
    simulation.stop();
    if (pinned) {
      pinned.fx = null;
      pinned.fy = null;
      pinned = null;
    }
    for (const n of nodes) {
      n.vx = 0;
      n.vy = 0;
    }
  }
  function step(count = 3, passes = 20) {
    for (let i = 0; i < count; i++) {
      simulation.tick();
      for (const n of nodes) clampNode(n, width, height);
    }
    separateLabels(nodes, width, height, passes);
    repairLabels(nodes, width, height);
    publish();
  }
  function startDrag(id) {
    stopMotion();
    pinned = index.get(id) || null;
    if (pinned) {
      pinned.fx = pinned.x;
      pinned.fy = pinned.y;
      simulation.alpha(0.58);
    }
  }
  function drag(id, x, y) {
    if (!pinned || pinned.id !== id) return;
    [pinned.fx, pinned.fy] = boundedPosition(pinned, x, y, width, height);
    pinned.x = pinned.fx;
    pinned.y = pinned.fy;
    simulation.alpha(0.52);
    step(3, 30);
  }
  function endDrag() {
    if (!pinned) return;
    simulation.alpha(0.25);
    ticks = 0;
    const animate = () => {
      step(2, 40);
      ticks++;
      if (ticks < 15 && request) {
        frame = request(animate);
      } else {
        stopMotion();
        separateLabels(nodes, width, height, 140);
        repairLabels(nodes, width, height);
        publish();
      }
    };
    if (request) frame = request(animate);
    else {
      step(24, 60);
      stopMotion();
      publish();
    }
  }
  // A route-scoped snapshot can restore the actual drag-adjusted diagram.
  // Validate the whole snapshot before changing any live node or frame.
  function restore(savedCoords) {
    if (!(savedCoords instanceof Map) || savedCoords.size !== nodes.length)
      return false;
    const validated = new Map();
    for (const n of nodes) {
      const position = savedCoords.get(n.id);
      if (
        !Array.isArray(position) ||
        position.length !== 2 ||
        !position.every(Number.isFinite)
      ) return false;
      validated.set(n.id, boundedPosition(n, ...position, width, height));
    }
    stopMotion();
    for (const n of nodes) {
      [n.x, n.y] = validated.get(n.id);
      n.vx = n.vy = 0;
      n.fx = n.fy = null;
    }
    simulation.alpha(0).stop();
    publish();
    return true;
  }
  function reset() {
    stopMotion();
    for (const n of nodes) {
      [n.x, n.y] = initial.get(n.id);
      n.vx = 0;
      n.vy = 0;
      n.fx = null;
      n.fy = null;
    }
    simulation.alpha(0).stop();
    publish();
  }
  publish(false);
  return {
    width,
    height,
    coords,
    metrics,
    initial,
    startDrag,
    drag,
    endDrag,
    stopMotion,
    restore,
    reset,
    components: graphComponents(people, relations).groups.length,
  };
}
export function networkCoordinates(people, relations) {
  return createForceNetwork(people, relations).coords;
}

export function camera(
  scale = 1,
  x = 0,
  y = 0,
  width = GRAPH_WIDTH,
  height = GRAPH_HEIGHT,
) {
  const z = clamp(Number(scale) || 1, 1, 6);
  const pad = z === 1 ? 0 : 35;
  return {
    scale: z,
    x: clamp(Number(x) || 0, width * (1 - z) - pad, pad),
    y: clamp(Number(y) || 0, height * (1 - z) - pad, pad),
  };
}
export function zoomAt(
  view,
  nextScale,
  px = GRAPH_WIDTH / 2,
  py = GRAPH_HEIGHT / 2,
  width = GRAPH_WIDTH,
  height = GRAPH_HEIGHT,
) {
  const z = clamp(Number(nextScale) || 1, 1, 6),
    ratio = z / view.scale;
  return camera(
    z,
    px - (px - view.x) * ratio,
    py - (py - view.y) * ratio,
    width,
    height,
  );
}
export function focusCamera(
  coords,
  selected,
  scale = 2.6,
  width = GRAPH_WIDTH,
  height = GRAPH_HEIGHT,
) {
  const p = coords.get(selected);
  if (!p) return camera(1, 0, 0, width, height);
  return camera(
    scale,
    width / 2 - p[0] * scale,
    height / 2 - p[1] * scale,
    width,
    height,
  );
}

export function wireNetwork(svg, state, onCamera, onGeometry, onReset) {
  let drag = null,
    suppressClick = false,
    generation = state.generation ?? 0;
  const pointers = new Map();
  const dimensions = () => [
    state.width || GRAPH_WIDTH,
    state.height || GRAPH_HEIGHT,
  ];
  const local = (x, y) => {
    const pt = svg.createSVGPoint();
    pt.x = x;
    pt.y = y;
    const matrix = svg.getScreenCTM();
    return matrix ? pt.matrixTransform(matrix.inverse()) : pt;
  };
  const capture = (id) => {
    try {
      if (!svg.hasPointerCapture(id)) svg.setPointerCapture(id);
    } catch {}
  };
  const release = (id) => {
    try {
      if (svg.hasPointerCapture(id)) svg.releasePointerCapture(id);
    } catch {}
  };
  const clear = () => {
    const ids = [...pointers.keys()];
    pointers.clear();
    state.model?.stopMotion();
    drag = null;
    suppressClick = false;
    svg.classList.remove("is-dragging");
    ids.forEach(release);
  };
  const sync = () => {
    if (generation !== (state.generation ?? 0)) {
      clear();
      generation = state.generation ?? 0;
    }
  };
  const apply = (view) => {
    state.view = view;
    onCamera(view);
  };
  const zoom = (view, scale, x, y) => {
    const [w, h] = dimensions();
    return zoomAt(view, scale, x ?? w / 2, y ?? h / 2, w, h);
  };
  const down = (ev) => {
    sync();
    if (ev.button !== 0 || ev.target.closest("a,button,input")) return;
    // A fresh deliberate click must never inherit a preceding drag's suppression.
    if (!pointers.size) {
      suppressClick = false;
      state.model?.stopMotion();
    }
    const point = local(ev.clientX, ev.clientY);
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pointers.size === 2) {
      state.model?.stopMotion();
      const [a, b] = [...pointers.values()];
      drag = {
        kind: "pinch",
        distance: Math.hypot(a.x - b.x, a.y - b.y),
        view: { ...state.view },
        anchor: local((a.x + b.x) / 2, (a.y + b.y) / 2),
        moved: true,
      };
      for (const id of pointers.keys()) capture(id);
      ev.preventDefault();
      return;
    }
    // Native touch targeting can be adjusted to a nearby label. Decide
    // node drag versus graph pan from the physical pointer coordinate.
    const hit =
      ev.pointerType === "touch" || ev.pointerType === "pen"
        ? document.elementFromPoint(ev.clientX, ev.clientY)
        : ev.target;
    const id = hit?.closest(".pa-person-node")?.dataset.id;
    drag = {
      kind: id ? "node" : "pan",
      id,
      point,
      client: [ev.clientX, ev.clientY],
      view: { ...state.view },
      position: id ? [...(state.coords.get(id) || [0, 0])] : null,
      moved: false,
      pointerId: ev.pointerId,
    };
  };
  const move = (ev) => {
    sync();
    if (!drag || !pointers.has(ev.pointerId)) return;
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (drag.kind === "pinch" && pointers.size === 2) {
      const [a, b] = [...pointers.values()],
        distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (drag.distance > 0)
        apply(
          zoom(
            drag.view,
            (drag.view.scale * distance) / drag.distance,
            drag.anchor.x,
            drag.anchor.y,
          ),
        );
      ev.preventDefault();
      return;
    }
    if (ev.pointerId !== drag.pointerId) return;
    if (
      !drag.moved &&
      Math.hypot(ev.clientX - drag.client[0], ev.clientY - drag.client[1]) < 5
    )
      return;
    if (!drag.moved) {
      drag.moved = true;
      capture(ev.pointerId);
      if (drag.kind === "node") state.model?.startDrag(drag.id);
      svg.classList.add("is-dragging");
    }
    const p = local(ev.clientX, ev.clientY),
      dx = p.x - drag.point.x,
      dy = p.y - drag.point.y,
      [w, h] = dimensions();
    if (drag.kind === "node") {
      const [x, y] = drag.position;
      state.model?.drag(
        drag.id,
        x + dx / state.view.scale,
        y + dy / state.view.scale,
      );
    } else
      apply(camera(drag.view.scale, drag.view.x + dx, drag.view.y + dy, w, h));
    ev.preventDefault();
  };
  const up = (ev) => {
    sync();
    pointers.delete(ev.pointerId);
    if (drag?.moved) {
      suppressClick = true;
      if (drag.kind === "node") state.model?.endDrag();
    }
    if (!pointers.size || drag?.kind === "pinch") {
      drag = null;
      svg.classList.remove("is-dragging");
    }
    release(ev.pointerId);
  };
  const leave = (ev) => {
    if (!svg.hasPointerCapture(ev.pointerId) && pointers.has(ev.pointerId))
      up(ev);
  };
  const lost = (ev) => {
    if (ev.target === svg && pointers.has(ev.pointerId)) up(ev);
  };
  const click = (ev) => {
    sync();
    if (suppressClick) {
      suppressClick = false;
      ev.stopPropagation();
      ev.preventDefault();
    }
  };
  const wheel = (ev) => {
    sync();
    if (!ev.ctrlKey && !ev.metaKey) return;
    ev.preventDefault();
    const p = local(ev.clientX, ev.clientY);
    apply(
      zoom(
        state.view,
        state.view.scale * Math.exp(-ev.deltaY * 0.003),
        p.x,
        p.y,
      ),
    );
  };
  const key = (ev) => {
    sync();
    if (
      ![
        "+",
        "=",
        "-",
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown",
        "Home",
      ].includes(ev.key)
    )
      return;
    ev.preventDefault();
    if (ev.key === "Home") {
      clear();
      return onReset();
    }
    if (["+", "=", "-"].includes(ev.key))
      return apply(
        zoom(state.view, state.view.scale * (ev.key === "-" ? 1 / 1.3 : 1.3)),
      );
    const dx = ev.key === "ArrowLeft" ? 45 : ev.key === "ArrowRight" ? -45 : 0,
      dy = ev.key === "ArrowUp" ? 45 : ev.key === "ArrowDown" ? -45 : 0,
      [w, h] = dimensions();
    apply(camera(state.view.scale, state.view.x + dx, state.view.y + dy, w, h));
  };
  svg.addEventListener("pointerdown", down);
  svg.addEventListener("pointermove", move);
  svg.addEventListener("pointerup", up);
  svg.addEventListener("pointercancel", up);
  svg.addEventListener("pointerleave", leave);
  svg.addEventListener("lostpointercapture", lost);
  svg.addEventListener("click", click, true);
  svg.addEventListener("wheel", wheel, { passive: false });
  svg.addEventListener("keydown", key);
  return () => {
    clear();
    svg.removeEventListener("pointerdown", down);
    svg.removeEventListener("pointermove", move);
    svg.removeEventListener("pointerup", up);
    svg.removeEventListener("pointercancel", up);
    svg.removeEventListener("pointerleave", leave);
    svg.removeEventListener("lostpointercapture", lost);
    svg.removeEventListener("click", click, true);
    svg.removeEventListener("wheel", wheel);
    svg.removeEventListener("keydown", key);
  };
}
