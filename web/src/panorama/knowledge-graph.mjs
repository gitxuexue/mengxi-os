/** Deterministic, offline relationship graph geometry and interactive SVG camera. */
export const GRAPH_WIDTH = 720;
export const GRAPH_HEIGHT = 480;
export const GROUP_COLORS = [
  "#397b67",
  "#a56830",
  "#766890",
  "#43788f",
  "#ad5948",
  "#687b40",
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

/**
 * A readable relationship slice, not a dense force graph. Each target is
 * accompanied by its actual shortest-path ancestors. Pagination changes the
 * target tier without losing access to the full relation directory.
 */
export function focusNetwork(
  people,
  relations,
  root,
  level = 1,
  page = 0,
  mobile = false,
) {
  const { depths, parents } = relationshipTree(people, relations, root);
  const depth = clamp(Number(level) || 1, 1, 3);
  const targets = [...depths].filter(([, d]) => d === depth).map(([id]) => id);
  const pageSize = mobile ? (depth === 1 ? 6 : 4) : depth === 1 ? 12 : 8;
  const pages = Math.max(1, Math.ceil(targets.length / pageSize));
  const current = clamp(Math.floor(Number(page) || 0), 0, pages - 1);
  const visible = new Set(depths.has(root) ? [root] : []);
  const selected = targets.slice(current * pageSize, (current + 1) * pageSize);
  for (const id of selected) {
    let path = id;
    while (path != null && !visible.has(path)) {
      visible.add(path);
      path = parents.get(path);
    }
  }
  const width = mobile ? 360 : 720,
    columns = mobile ? 2 : 4;
  const card = { width: mobile ? 154 : 150, height: mobile ? 68 : 66 };
  const coords = new Map(),
    rows = [];
  let y = card.height / 2 + 15,
    lastY = y;
  for (let d = 0; d <= depth; d++) {
    const ids = [...depths]
      .filter(([id, n]) => n === d && visible.has(id))
      .map(([id]) => id);
    if (!ids.length) continue;
    const rowCount = Math.ceil(ids.length / columns);
    rows.push({ depth: d, y: y - card.height / 2 - 7 });
    for (let row = 0; row < rowCount; row++) {
      const slice = ids.slice(row * columns, (row + 1) * columns);
      lastY = y + row * (card.height + 20);
      for (let j = 0; j < slice.length; j++)
        coords.set(slice[j], [
          width / 2 + (j - (slice.length - 1) / 2) * (width / columns),
          lastY,
        ]);
    }
    y = lastY + card.height + 42;
  }
  const height = Math.max(mobile ? 205 : 230, lastY + card.height / 2 + 22);
  return {
    depth,
    page: current,
    pages,
    total: targets.length,
    pageSize,
    selected,
    visible,
    coords,
    width,
    height,
    card,
    rows,
    depths,
    parents,
  };
}

/** Exact, in-view card/dot movement; dragging cannot overlap another target. */
export function boundedNode(
  coords,
  id,
  point,
  width,
  height,
  card = null,
  radius = 8,
) {
  const halfX = card ? card.width / 2 : radius,
    halfY = card ? card.height / 2 : radius;
  const x = clamp(point[0], halfX + 5, width - halfX - 5);
  const y = clamp(point[1], halfY + 5, height - halfY - 5);
  for (const [other, [a, b]] of coords) {
    if (other === id) continue;
    if (
      card
        ? Math.abs(a - x) < card.width + 5 && Math.abs(b - y) < card.height + 5
        : Math.hypot(a - x, b - y) < radius * 2 + 2
    )
      return null;
  }
  return [x, y];
}

/** Names wrap inside the visible hit card (not a detached hover label). */
export function wrapNetworkName(name, limit = 18) {
  const lines = [];
  let line = "",
    units = 0;
  for (const token of String(name).split(/(?<=\s)|(?=\s)/u)) {
    if (!token.trim()) {
      if (line) {
        line += " ";
        units += 0.7;
      }
      continue;
    }
    const len = [...token].reduce(
      (a, c) => a + (/[^\x00-\x7F]/.test(c) ? 1.6 : 1),
      0,
    );
    if (line && units + len > limit) {
      lines.push(line.trim());
      line = "";
      units = 0;
    }
    if (len <= limit) {
      line += token;
      units += len;
      continue;
    }
    for (const ch of token) {
      const n = /[^\x00-\x7F]/.test(ch) ? 1.6 : 1;
      if (units + n > limit) {
        lines.push(line.trim());
        line = "";
        units = 0;
      }
      line += ch;
      units += n;
    }
  }
  if (line.trim()) lines.push(line.trim());
  return lines.length ? lines : [""];
}

/** Soft cluster anchors keep each discipline legible without inventing edges. */
export function networkCoordinates(items, relations, groups) {
  const n = items.length,
    indices = new Map(items.map((p, i) => [p.id, i]));
  const buckets = new Map(
    groups.map((g) => [g.id, items.filter((p) => p.group === g.id)]),
  );
  const slots = [
    [351, 235],
    [531, 108],
    [579, 324],
    [344, 386],
    [141, 327],
    [151, 106],
  ];
  const anchors = new Map(
    groups.map((g, i) => [g.id, slots[i % slots.length]]),
  );
  const home = items.map((p) => {
    const bucket = buckets.get(p.group) || items,
      m = Math.max(1, bucket.length),
      j = Math.max(
        0,
        bucket.findIndex((v) => v.id === p.id),
      );
    const [cx, cy] = anchors.get(p.group) || [360, 240];
    const a = j * 2.39996323,
      r = Math.sqrt((j + 0.5) / m);
    return [cx + 83 * r * Math.cos(a), cy + 64 * r * Math.sin(a)];
  });
  let nodes = home.map((point) => [...point]);
  const edges = relations
    .map(({ from, to }) => [indices.get(from), indices.get(to)])
    .filter((x) => x.every(Number.isInteger));
  for (let step = 0; step < 115; step++) {
    const force = Array.from({ length: n }, () => [0, 0]);
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const dx = nodes[i][0] - nodes[j][0],
          dy = nodes[i][1] - nodes[j][1],
          dist = Math.max(1, Math.hypot(dx, dy));
        // Local collision repulsion only: a global repulsive field would pack
        // the graph against the frame instead of maintaining readable clusters.
        if (dist >= 23) continue;
        const f = ((23 - dist) * 0.19) / dist;
        force[i][0] += dx * f;
        force[i][1] += dy * f;
        force[j][0] -= dx * f;
        force[j][1] -= dy * f;
      }
    for (const [i, j] of edges) {
      const dx = nodes[i][0] - nodes[j][0],
        dy = nodes[i][1] - nodes[j][1],
        dist = Math.max(1, Math.hypot(dx, dy));
      const same = items[i].group === items[j].group;
      const ideal = same ? 45 : 170;
      const f = ((dist - ideal) * (same ? 0.014 : 0.002)) / dist;
      force[i][0] -= dx * f;
      force[i][1] -= dy * f;
      force[j][0] += dx * f;
      force[j][1] += dy * f;
    }
    const cooling = 3.5 * (1 - step / 135);
    nodes = nodes.map(([x, y], i) => {
      const [cx, cy] = home[i];
      return [
        clamp(
          x + clamp(force[i][0] + (cx - x) * 0.07, -cooling, cooling),
          23,
          697,
        ),
        clamp(
          y + clamp(force[i][1] + (cy - y) * 0.07, -cooling, cooling),
          24,
          456,
        ),
      ];
    });
  }
  return new Map(items.map((p, i) => [p.id, nodes[i]]));
}

/** Greedy, bounded caption placement. Every selected/direct caption has priority. */
export function placeNetworkLabels(candidates, coords) {
  const occupied = [],
    result = new Map();
  const collide = (a, b) =>
    a.x < b.x + b.w + 3 &&
    a.x + a.w + 3 > b.x &&
    a.y < b.y + b.h + 2 &&
    a.y + a.h + 2 > b.y;
  for (const candidate of candidates) {
    const point = coords.get(candidate.id);
    if (!point) continue;
    const [x, y] = point,
      fs = candidate.fontSize || 12,
      text = String(candidate.name);
    const w = [...text].reduce(
        (size, c) => size + (/[^\x00-\x7F]/.test(c) ? fs : fs * 0.61),
        1,
      ),
      h = fs + 5;
    const offsets = [
      [15, -10, "start"],
      [-15, -10, "end"],
      [15, 16, "start"],
      [-15, 16, "end"],
      [0, -19, "middle"],
      [0, 29, "middle"],
      [22, -22, "start"],
      [-22, -22, "end"],
      [22, 30, "start"],
      [-22, 30, "end"],
      [0, -35, "middle"],
      [0, 44, "middle"],
    ];
    let chosen = null;
    for (const [dx, dy, anchor] of offsets) {
      const left =
        x + dx - (anchor === "end" ? w : anchor === "middle" ? w / 2 : 0);
      const box = { x: left, y: y + dy - fs, w, h };
      if (
        left < 6 ||
        left + w > GRAPH_WIDTH - 6 ||
        box.y < 5 ||
        box.y + h > GRAPH_HEIGHT - 5 ||
        occupied.some((b) => collide(box, b))
      )
        continue;
      if (
        candidates.some((c) => {
          if (c.id === candidate.id) return false;
          const p = coords.get(c.id);
          return (
            p &&
            p[0] > box.x - 4 &&
            p[0] < box.x + box.w + 4 &&
            p[1] > box.y - 3 &&
            p[1] < box.y + box.h + 3
          );
        })
      )
        continue;
      chosen = { dx, dy, anchor, box };
      break;
    }
    // Lower priority names remain available through native titles and the
    // complete person picker rather than overwhelming the view with collisions.
    if (chosen) {
      result.set(candidate.id, chosen);
      occupied.push(chosen.box);
    }
  }
  return result;
}

export function camera(
  scale = 1,
  x = 0,
  y = 0,
  width = GRAPH_WIDTH,
  height = GRAPH_HEIGHT,
) {
  const z = clamp(Number(scale) || 1, 1, 4);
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
  const z = clamp(Number(nextScale) || 1, 1, 4),
    ratio = z / view.scale;
  return camera(
    z,
    px - (px - view.x) * ratio,
    py - (py - view.y) * ratio,
    width,
    height,
  );
}
export function focusCamera(coords, selected, neighborhood) {
  const origin = coords.get(selected);
  if (!origin) return camera();
  const points = [...neighborhood].map((id) => coords.get(id)).filter(Boolean);
  // Keep the selected person centered while fitting the immediate neighborhood.
  const extentX = Math.max(
    75,
    ...points.map((p) => Math.abs(p[0] - origin[0])),
  );
  const extentY = Math.max(
    55,
    ...points.map((p) => Math.abs(p[1] - origin[1])),
  );
  const z = clamp(Math.min(310 / extentX, 200 / extentY), 1.45, 3.3);
  return camera(
    z,
    GRAPH_WIDTH / 2 - origin[0] * z,
    GRAPH_HEIGHT / 2 - origin[1] * z,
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
    if (!pointers.size) suppressClick = false;
    const point = local(ev.clientX, ev.clientY);
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pointers.size === 2) {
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
    const id = ev.target.closest(".pa-person-node")?.dataset.id;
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
      svg.classList.add("is-dragging");
    }
    const p = local(ev.clientX, ev.clientY),
      dx = p.x - drag.point.x,
      dy = p.y - drag.point.y,
      [w, h] = dimensions();
    if (drag.kind === "node") {
      const [x, y] = drag.position;
      const point = boundedNode(
        state.coords,
        drag.id,
        [x + dx / state.view.scale, y + dy / state.view.scale],
        w,
        h,
        state.card,
        8,
      );
      if (point) {
        state.coords.set(drag.id, point);
        onGeometry(drag.id);
      }
    } else
      apply(camera(drag.view.scale, drag.view.x + dx, drag.view.y + dy, w, h));
    ev.preventDefault();
  };
  const up = (ev) => {
    sync();
    pointers.delete(ev.pointerId);
    if (drag?.moved) suppressClick = true;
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
    if (pointers.has(ev.pointerId)) up(ev);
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
