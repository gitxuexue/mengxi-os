import {
  printingSchedule,
  segmentComparison,
  tuningComparison,
  resonanceResponse,
  mirrorImage,
} from "./labs-v4-physics.js";

import { VISUAL_PALETTE as P } from "../share/visual-palette.mjs";

const W = 960,
  H = 450,
  TAU = 2 * Math.PI,
  RAD = Math.PI / 180;
const colors = Object.freeze({
  ...P,
  paper: P.white,
  sand: P.paper,
  soft: P.blueSoft,
});
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export function makeDrawing(ctx, lang = "zh") {
  const L = (a, b) => (lang === "en" ? b : a);
  const line = (x, y, X, Y, col = colors.line, width = 2, dash = []) => {
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(X, Y);
    ctx.stroke();
    ctx.restore();
  };
  const poly = (
    points,
    fill = null,
    stroke = colors.ink,
    width = 2,
    dash = [],
  ) => {
    if (!points.length) return;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const p of points.slice(1)) ctx.lineTo(...p);
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.setLineDash(dash);
      ctx.stroke();
    }
    ctx.restore();
  };
  const circle = (x, y, r, fill = null, stroke = colors.line, width = 2) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0, r), 0, TAU);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    ctx.restore();
  };
  const arc = (x, y, r, a, b, col = colors.lapis, width = 2) => {
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(x, y, r, a, b);
    ctx.stroke();
    ctx.restore();
  };
  const box = (
    x,
    y,
    w,
    h,
    fill = colors.paper,
    stroke = colors.line,
    r = 4,
  ) => {
    ctx.save();
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else ctx.rect(x, y, w, h);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  };
  const text = (
    v,
    x,
    y,
    size = 19,
    col = colors.ink,
    align = "center",
    weight = 500,
  ) => {
    ctx.save();
    ctx.fillStyle = col;
    ctx.font = `${weight} ${size}px system-ui, "Microsoft YaHei", sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillText(String(v), x, y);
    ctx.restore();
  };
  const pointer = (x, y, X, Y, col = colors.red, width = 3) => {
    line(x, y, X, Y, col, width);
    const a = Math.atan2(Y - y, X - x),
      s = 12;
    poly(
      [
        [X, Y],
        [X - s * Math.cos(a - 0.42), Y - s * Math.sin(a - 0.42)],
        [X - s * Math.cos(a + 0.42), Y - s * Math.sin(a + 0.42)],
      ],
      col,
      col,
      0,
    );
  };
  const title = (zh, en, subZh = "", subEn = "") => {
    text(L(zh, en), 28, 29, 20, colors.ink, "left", 700);
    if (subZh || subEn) text(L(subZh, subEn), 28, 56, 14, colors.muted, "left");
  };
  const label = (v, x, y, col = colors.muted) => text(v, x, y, 16, col);
  const graph = (
    f,
    min,
    max,
    ymin,
    ymax,
    x = 500,
    y = 85,
    w = 400,
    h = 285,
    col = colors.lapis,
  ) => {
    box(x, y, w, h, P.paper);
    for (let i = 1; i < 5; i++) {
      line(x, y + (h * i) / 5, x + w, y + (h * i) / 5, colors.line, 1);
      line(x + (w * i) / 5, y, x + (w * i) / 5, y + h, colors.line, 1);
    }
    const pts = [];
    for (let i = 0; i <= 160; i++) {
      const a = min + ((max - min) * i) / 160,
        v = f(a);
      pts.push([x + (w * i) / 160, y + h - ((v - ymin) / (ymax - ymin)) * h]);
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    poly(pts, null, col, 3);
    ctx.restore();
    return {
      x: (v) => x + ((v - min) / (max - min)) * w,
      y: (v) => y + h - ((v - ymin) / (ymax - ymin)) * h,
    };
  };
  const arrowObject = (x, y, h, col = colors.red) => {
    line(x, y, x, y - h, col, 5);
    pointer(x, y, x, y - h, col, 5);
  };
  const paper = (x, y, angle = 0, s = 1) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(s, s);
    circle(0, -19, 8, colors.sand, colors.gold);
    line(0, -10, 0, 11, colors.gold, 4);
    line(-16, 0, 16, 0, colors.gold, 4);
    line(0, 11, -10, 24, colors.gold, 4);
    line(0, 11, 10, 24, colors.gold, 4);
    ctx.restore();
  };
  return {
    L,
    line,
    poly,
    circle,
    arc,
    box,
    text,
    pointer,
    title,
    label,
    graph,
    arrowObject,
    paper,
    ctx,
  };
}
const n = (v, d = 2) => Number(v).toFixed(d);
function backdrop(ctx) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = colors.paper;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = P.line;
  ctx.lineWidth = 0.6;
  for (let x = 0; x < W; x += 30) {
    ctx.beginPath();
    ctx.moveTo(x, 72);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 72; y < H; y += 30) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
}
function bars(D, values, max, x = 540, y = 90, w = 350, h = 300) {
  const { box, text, line } = D;
  line(x, y + h, x + w, y + h, colors.ink, 1);
  values.forEach((item, i) => {
    const xx = x + (i * w) / values.length + 18,
      bw = w / values.length - 36,
      hh = clamp((Math.abs(item.value) / Math.max(1e-12, max)) * h, 0, h);
    box(xx, y + h - hh, bw, hh, item.color ?? colors.lapis, null, 2);
    text(item.label, xx + bw / 2, y + h + 24, 15, colors.muted);
    text(
      n(item.value, 2),
      xx + bw / 2,
      y + h - hh - 16,
      18,
      colors.ink,
      "center",
      700,
    );
  });
}
function wave(D, frequency, phase, base, amp, col) {
  const pts = [];
  for (let i = 0; i <= 260; i++) {
    const xx = 52 + i * 3.3;
    pts.push([
      xx,
      base +
        amp *
          Math.sin((i / 260) * TAU * frequency + phase) *
          Math.sin((i / 260) * Math.PI),
    ]);
  }
  D.poly(pts, null, col, 3);
}
const termNames = [
  ["孟春", "Early spring"],
  ["仲春", "Mid-spring"],
  ["季春", "Late spring"],
  ["孟夏", "Early summer"],
  ["仲夏", "Mid-summer"],
  ["季夏", "Late summer"],
  ["孟秋", "Early autumn"],
  ["仲秋", "Mid-autumn"],
  ["季秋", "Late autumn"],
  ["孟冬", "Early winter"],
  ["仲冬", "Mid-winter"],
  ["季冬", "Late winter"],
];
export function drawLab(ctx, lab, p, o, lang, time = 0, options = {}) {
  backdrop(ctx);
  const D = makeDrawing(ctx, lang),
    {
      L,
      line,
      poly,
      circle,
      arc,
      box,
      text,
      pointer,
      title,
      label,
      graph,
      arrowObject,
      paper,
    } = D;
  const t = time,
    animate = options.running !== false;
  switch (lab.id) {
    case "printing": {
      title(
        "双版流水线",
        "Two-plate printing pipeline",
        "每组最多50份 · 假设并行节拍",
        "Batches of up to 50 · hypothetical scheduling",
      );
      const q = printingSchedule(p),
        total = Math.max(q.parallel, 1),
        at = animate ? ((t * total) / 10) % total : 0,
        completed = q.end.filter((e) => e <= at).length;
      for (let i = 0; i < 2; i++) {
        const x = 90 + i * 440;
        box(x, 103, 345, 190, P.clayLight, colors.gold, 10);
        text(
          L("版台 ", "Plate ") + (i + 1),
          x + 172,
          124,
          20,
          colors.ink,
          "center",
          700,
        );
        const active = q.ready.some(
          (r, j) => j % 2 === i && at >= r - p.setup && at < q.end[j],
        );
        const printing = q.ready.some(
          (r, j) =>
            j % 2 === i &&
            at >= Math.max(r, j ? q.end[j - 1] : 0) &&
            at < q.end[j],
        );
        const chars = ["梦", "溪", "笔", "谈", "格", "物", "致", "知"];
        for (let j = 0; j < 8; j++) {
          let xx = x + 55 + (j % 4) * 62,
            yy = 151 + Math.floor(j / 4) * 58;
          box(xx, yy, 52, 49, active ? P.celadonSoft : P.clay, colors.gold, 3);
          text(chars[j], xx + 26, yy + 25, 23, colors.ink);
        }
        box(x + 52, 271, 240, 30, printing ? P.celadonSoft : P.clayLight);
        text(
          printing
            ? L("印刷中", "Printing")
            : active
              ? L("排版中", "Setting type")
              : L("待命", "Idle"),
          x + 172,
          285,
          15,
          colors.muted,
        );
      }
      for (let i = 0; i < q.end.length; i++) {
        const x = 66 + (830 * (q.ready[i] - p.setup)) / total,
          w = (830 * (q.end[i] - q.ready[i] + p.setup)) / total;
        box(
          x,
          340 + (i % 2) * 29,
          Math.max(3, w),
          23,
          i % 2 === 0 ? P.celadonMid : P.porcelainBlue,
          null,
          2,
        );
      }
      line(
        66 + (830 * at) / total,
        325,
        66 + (830 * at) / total,
        398,
        colors.red,
        3,
      );
      text(
        L("已完成批次", "Completed batches") + ` ${completed}/${q.end.length}`,
        480,
        424,
        17,
        colors.ink,
      );
      break;
    }
    case "declination": {
      title(
        "磁针与真方向",
        "Needle and true direction",
        "理想支承阻尼 · 非历史测量",
        "Illustrative support damping, not historical measurement",
      );
      const cx = 300,
        cy = 240,
        r = 143;
      circle(cx, cy, r, P.blueSoft, colors.lapis, 3);
      for (let i = 0; i < 72; i++) {
        const a = (i * TAU) / 72;
        line(
          cx + Math.sin(a) * (r - (i % 6 === 0 ? 15 : 6)),
          cy - Math.cos(a) * (r - (i % 6 === 0 ? 15 : 6)),
          cx + Math.sin(a) * r,
          cy - Math.cos(a) * r,
          colors.muted,
          i % 6 === 0 ? 2 : 1,
        );
      }
      for (let i = 0; i < 4; i++)
        text(
          ["N", "E", "S", "W"][i],
          cx + Math.sin((i * Math.PI) / 2) * 119,
          cy - Math.cos((i * Math.PI) / 2) * 119,
          22,
          colors.ink,
        );
      const damp = [0.55, 1.05, 1.5, 2.1][options.support ?? 0],
        wiggle = animate ? 20 * Math.exp(-(t % 6) * damp) * Math.cos(t * 4) : 0;
      for (const [angle, col] of [
        [p.heading, colors.red],
        [o.magnetic + wiggle, colors.blue],
      ]) {
        const a = angle * RAD;
        pointer(cx, cy, cx + 115 * Math.sin(a), cy - 115 * Math.cos(a), col, 5);
      }
      circle(cx, cy, 8, colors.gold, colors.ink);
      label(L("朱砂：真向 · 石青：磁向", "Red: true · Lapis: magnetic"), cx, 411);
      const g = graph(
        (x) => 20 * Math.exp(-damp * x) * Math.cos(4 * x),
        0,
        6,
        -20,
        20,
        550,
        105,
        350,
        235,
        colors.blue,
      );
      line(550, g.y(0), 900, g.y(0), colors.gold, 2, [8, 5]);
      label(L("假设衰减摆幅", "Illustrative damped oscillation"), 725, 365);
      break;
    }
    case "pinhole": {
      const mirror = options.mirror === true;
      title(
        mirror ? "凹面镜近轴光线" : "小孔成像光线",
        mirror ? "Paraxial concave-mirror rays" : "Pinhole ray diagram",
        mirror
          ? "物距跨越焦距时，实像和虚像改变"
          : "像高与物高的比例由距离比决定",
        mirror
          ? "Image sign changes across focal distance"
          : "Distance ratio determines image magnification",
      );
      const cy = 245,
        axis = colors.muted;
      line(40, cy, 920, cy, axis, 1, [9, 6]);
      if (!mirror) {
        const maxD = Math.max(p.u, p.v),
          scale = 350 / maxD,
          center = 480,
          x = 480 - p.u * scale,
          X = 480 + p.v * scale,
          hscale = 120 / Math.max(p.height, Math.abs(o.image), 1),
          h = p.height * hscale,
          H2 = o.image * hscale;
        line(center, 75, center, cy - 5, colors.lapis, 9);
        line(center, cy + 5, center, 420, colors.lapis, 9);
        arrowObject(x, cy, h, colors.red);
        arrowObject(X, cy, H2, colors.blue);
        line(x, cy - h, center, cy, colors.gold, 2.5);
        line(center, cy, X, cy - H2, colors.gold, 2.5);
        circle(center, cy, 4, colors.ink, null);
        line(x, 390, center, 390, axis, 2);
        line(center, 390, X, 390, axis, 2);
        text(`u=${p.u}, v=${p.v}`, 480, 420, 17);
        label(L("物", "Object"), x, cy - h - 22);
        label(L("倒像", "Inverted image"), X, cy - H2 + 20);
      } else {
        const m = mirrorImage(p.u, p.height),
          f = 30,
          dist = m.distance ?? 0,
          maxD = Math.max(100, p.u, Math.min(Math.abs(dist), 400)),
          scale = 315 / maxD,
          mirrorX = 610,
          x = mirrorX - p.u * scale,
          F = mirrorX - f * scale,
          focusH =
            (135 * p.height) /
            Math.max(p.height, Math.abs(m.height ?? p.height)),
          h = focusH;
        // The mirror profile is a diagram. Reflection rays are mathematically paraxial.
        const pts = [];
        for (let j = -1; j <= 1.001; j += 0.025) {
          pts.push([mirrorX - 26 * j * j, cy + 150 * j]);
        }
        poly(pts, null, colors.blue, 5);
        circle(F, cy, 4, colors.gold, null);
        text("F", F, cy + 22, 14, colors.gold);
        arrowObject(x, cy, h, colors.red);
        line(x, cy - h, mirrorX, cy - h, colors.gold, 2);
        if (m.kind === "parallel") {
          line(
            mirrorX,
            cy - h,
            42,
            cy - h + ((mirrorX - 42) * h) / (f * scale),
            colors.gold,
            2,
          );
          line(x, cy - h, mirrorX, cy, colors.red, 2);
          line(
            mirrorX,
            cy,
            52,
            cy + ((mirrorX - 52) * h) / (p.u * scale),
            colors.red,
            2,
          );
          text(
            L(
              "物在焦点 · 反射光平行",
              "Object at focus · reflected rays parallel",
            ),
            480,
            413,
            18,
            colors.muted,
          );
        } else {
          const ix = mirrorX - dist * scale,
            ih = (m.height / p.height) * focusH,
            virtual = m.kind === "virtual";
          const endpoint = virtual
            ? Math.max(50, x - 170)
            : clamp(ix, 50, mirrorX - 10);
          const rayY = cy - h + ((endpoint - mirrorX) * h) / (F - mirrorX);
          line(mirrorX, cy - h, endpoint, rayY, colors.gold, 2);
          line(x, cy - h, mirrorX, cy, colors.red, 2);
          line(
            mirrorX,
            cy,
            endpoint,
            cy - ((endpoint - mirrorX) * h) / (p.u * scale),
            colors.red,
            2,
          );
          if (virtual) {
            line(
              mirrorX,
              cy - h,
              clamp(ix, mirrorX, 915),
              cy - ih,
              colors.gold,
              2,
              [6, 5],
            );
            line(
              mirrorX,
              cy,
              clamp(ix, mirrorX, 915),
              cy - ih,
              colors.red,
              2,
              [6, 5],
            );
          }
          if (ix >= 48 && ix <= 915 && Math.abs(ih) < 195)
            arrowObject(ix, cy, ih, colors.blue);
          else
            text(
              L("像位于图外", "Image outside diagram"),
              800,
              90,
              15,
              colors.blue,
            );
          text(
            (virtual
              ? L("正立虚像", "Upright virtual image")
              : L("倒立实像", "Inverted real image")) + ` · v=${n(dist)}`,
            480,
            414,
            17,
            colors.ink,
          );
        }
      }
      break;
    }
    case "moon": {
      title(
        "月面明暗",
        "Moon illumination",
        "均匀朔望周期的视几何",
        "View geometry of a uniform synodic cycle",
      );
      const cx = 288,
        cy = 235,
        r = 143,
        phase = (TAU * p.day) / 29.53059,
        wax = p.day <= 29.53059 / 2,
        k = Math.cos(phase);
      circle(cx, cy, r, P.night, colors.blue, 2);
      const pts = [];
      for (let j = 0; j <= 80; j++) {
        const a = -Math.PI / 2 + (Math.PI * j) / 80;
        pts.push([cx + (wax ? 1 : -1) * r * Math.cos(a), cy + r * Math.sin(a)]);
      }
      for (let j = 80; j >= 0; j--) {
        const a = -Math.PI / 2 + (Math.PI * j) / 80;
        pts.push([
          cx + (wax ? 1 : -1) * r * k * Math.cos(a),
          cy + r * Math.sin(a),
        ]);
      }
      if (o.lit > 0.000001) poly(pts, P.moonlight, null);
      text(n(o.lit, 1) + "%", cx, 411, 25, colors.ink, "center", 700);
      const g = graph(
        (x) => 50 * (1 - Math.cos((TAU * x) / 29.53059)),
        0,
        29.53059,
        0,
        100,
        520,
        104,
        386,
        260,
      );
      circle(g.x(p.day), g.y(o.lit), 6, colors.red, null);
      line(g.x(p.day), g.y(o.lit), g.x(p.day), 365, colors.red, 1, [5, 5]);
      label(L("0–29.53日 / 0–100%", "0–29.53 days / 0–100%"), 708, 392);
      break;
    }
    case "layers": {
      title(
        "平方层叠与隙积",
        "Square stacks and discrete summation",
        "全层轮廓保留；网格示意",
        "All layer outlines; grid is illustrative",
      );
      const N = Math.max(1, Math.round(p.n)),
        maxW = 380,
        dx = maxW / N / 1.6,
        dy = dx * 0.48,
        dz = Math.min(25, 250 / N),
        baseY = 375;
      for (let k = N; k >= 1; k--) {
        const s = (k * dx) / 2,
          r = (k * dy) / 2,
          x = 275,
          y = baseY - (N - k) * dz;
        poly(
          [
            [x - s, y - r],
            [x, y],
            [x + s, y - r],
            [x, y - 2 * r],
          ],
          k % 2 ? P.celadonMid : P.celadonSoft,
          colors.blue,
          1,
        );
        poly(
          [
            [x - s, y - r],
            [x, y],
            [x, y + dz * 0.5],
            [x - s, y - r + dz * 0.5],
          ],
          P.celadonDeep,
          colors.blue,
          1,
        );
        poly(
          [
            [x, y],
            [x + s, y - r],
            [x + s, y - r + dz * 0.5],
            [x, y + dz * 0.5],
          ],
          P.porcelainBlue,
          colors.blue,
          1,
        );
        const step = Math.max(1, Math.ceil(k / 10));
        for (let i = step; i < k; i += step) {
          const q = i / k;
          line(
            x - s + q * s,
            y - r + q * r,
            x + q * s,
            y - 2 * r + q * r,
            colors.muted,
            0.5,
          );
          line(
            x - s + q * s,
            y - r - q * r,
            x + q * s,
            y - q * r,
            colors.muted,
            0.5,
          );
        }
      }
      const approx = p.n ** 3 / 3;
      bars(
        D,
        [
          {
            label: L("离散和", "Discrete sum"),
            value: o.count,
            color: colors.lapis,
          },
          { label: L("积分", "Integral"), value: approx, color: colors.gold },
        ],
        o.count,
        530,
        105,
        340,
        255,
      );
      label(
        L("原文算例2层至12层共649件", "Historical example: 2–12 gives 649"),
        480,
        422,
      );
      break;
    }
    case "segment": {
      title(
        "圆弓与误差",
        "Circular segment and approximation",
        "弦、矢、精确弧长",
        "Chord, sagitta and exact arc",
      );
      const cx = 260,
        cy = 235,
        r = 140,
        a = p.theta * RAD,
        q = segmentComparison(p, o);
      circle(cx, cy, r, P.blueSoft, colors.blue, 3);
      const a0 = -Math.PI / 2 - a / 2,
        a1 = -Math.PI / 2 + a / 2,
        pts = [];
      for (let i = 0; i <= 120; i++) {
        const z = a0 + ((a1 - a0) * i) / 120;
        pts.push([cx + r * Math.cos(z), cy + r * Math.sin(z)]);
      }
      poly(pts, P.brassLight, null);
      arc(cx, cy, r, a0, a1, colors.red, 4);
      line(...pts[0], ...pts.at(-1), colors.blue, 3);
      const chordY = (pts[0][1] + pts.at(-1)[1]) / 2;
      line(cx, chordY, cx, cy - r, colors.lapis, 3, [6, 4]);
      text("c", cx + 22, chordY + 15, 18, colors.blue);
      text("h", cx + 16, (chordY + cy - r) / 2, 18, colors.red);
      if (q.approx != null) {
        bars(
          D,
          [
            { label: L("精确弧", "Exact arc"), value: q.exact },
            {
              label: L("近似弧", "Approximate"),
              value: q.approx,
              color: colors.gold,
            },
          ],
          Math.max(q.exact, q.approx),
          535,
          95,
          350,
          255,
        );
        text(
          L("相对误差", "Relative error") + ` ${n(q.error, 3)}%`,
          710,
          410,
          19,
          colors.red,
        );
      } else {
        text(
          L("此近似仅比较小弧", "Approximation compared on minor arcs only"),
          710,
          230,
          19,
          colors.muted,
        );
      }
      break;
    }
    case "density": {
      title(
        "体积和质量",
        "Volume and mass",
        "样品与名义水密度对照",
        "Sample against nominal water density",
      );
      const v = clamp(p.volume / 500, 0, 1),
        m = clamp(p.mass / 500, 0, 1);
      box(135, 115, 220, 250, P.paper, colors.blue);
      box(150, 350 - 210 * v, 190, 210 * v, colors.water, null, 1);
      text(n(p.volume, 1) + " mL", 245, 390, 19, colors.ink);
      box(590, 115, 220, 250, P.paper, colors.gold);
      box(605, 350 - 210 * m, 190, 210 * m, P.brass, null, 1);
      text(n(p.mass, 1) + " g", 700, 390, 19, colors.ink);
      text(
        "ρ = " + n(o.density, 3) + " g/mL",
        480,
        85,
        23,
        colors.lapis,
        "center",
        700,
      );
      break;
    }
    case "erosion": {
      title(
        "流水与侵蚀",
        "Flow and erosion",
        "两种理想累积曲线 · 非当地测量",
        "Two illustrative cumulative curves, not site measurements",
      );
      const g = graph(
        (x) => (p.rate * x) / 1000,
        0,
        Math.max(100, p.years),
        0,
        Math.max(0.1, o.depth),
        465,
        102,
        435,
        282,
        colors.lapis,
      );
      const alternate = (x) =>
          (p.rate * 5000 * (1 - Math.exp(-x / 5000))) / 1000,
        pts = [];
      for (let i = 0; i <= 160; i++) {
        const x = (p.years * i) / 160;
        pts.push([g.x(x), g.y(alternate(x))]);
      }
      poly(pts, null, colors.gold, 3, [8, 5]);
      const valley = clamp(o.depth / ((p.rate * 10000) / 1000 + 0.001), 0, 1),
        y = 215 + valley * 120;
      poly(
        [
          [55, 105],
          [165, 140],
          [212, y],
          [282, y],
          [350, 125],
          [410, 100],
          [410, 400],
          [55, 400],
        ],
        P.stone,
        colors.muted,
        2,
      );
      line(80, 130, 185, 235, colors.water, 4);
      line(185, 235, 247, y, colors.water, 4);
      line(247, y, 350, 235, colors.water, 4);
      label(L("理想谷底示意", "Illustrative valley floor"), 230, 421);
      label(
        L("石青实线：恒定速率 · 金色虚线：递减速率", "Lapis: constant · Gold dashed: declining"),
        680,
        410,
      );
      break;
    }
    case "waterlock": {
      title(
        "水闸与守恒",
        "Water gate and conservation",
        "开闸：两水面趋向同一高度",
        "Gate open: levels approach one equilibrium",
      );
      const amp = options.gate === false ? 1 : Math.exp(-Math.max(0, t) * 0.52),
        h1 = o.level + (p.h1 - o.level) * amp,
        h2 = o.level + (p.h2 - o.level) * amp,
        base = 390,
        scale = 45;
      for (const [x, h, A] of [
        [100, h1, p.a],
        [510, h2, p.b],
      ]) {
        const w = 320;
        box(x, 95, w, 295, P.paper, colors.blue, 2);
        box(x + 4, base - h * scale, w - 8, h * scale, colors.water, null, 0);
        line(
          x + 4,
          base - h * scale,
          x + w - 4,
          base - h * scale,
          colors.blue,
          3,
        );
        text(n(h, 3) + " m · A=" + A + " m²", x + w / 2, 414, 19, colors.ink);
      }
      const gateOpen = options.gate !== false;
      box(454, 118, 32, 244, gateOpen ? P.celadonSoft : P.wood, colors.gold, 3);
      line(
        90,
        base - o.level * scale,
        876,
        base - o.level * scale,
        colors.red,
        2,
        [7, 6],
      );
      if (gateOpen && Math.abs(h1 - h2) > 0.02)
        pointer(
          h1 > h2 ? 422 : 510,
          348,
          h1 > h2 ? 510 : 422,
          348,
          colors.lapis,
          4,
        );
      text(
        (gateOpen ? L("闸门开", "Gate open") : L("闸门闭", "Gate closed")) +
          " · " +
          L("目标平衡", "Equilibrium") +
          " " +
          n(o.level, 2) +
          "m",
        480,
        80,
        18,
        colors.muted,
      );
      break;
    }
    case "stability": {
      title(
        "重心与临界倾角",
        "Center of mass and tipping angle",
        "理想刚体示意 · 非建筑结构设计",
        "Ideal rigid body, not structural design",
      );
      const shapeScale = Math.min(220 / p.width, 245 / p.height),
        w = p.width * shapeScale,
        h = p.height * shapeScale,
        cx = 405,
        base = 357;
      ctx.save();
      ctx.translate(cx, base);
      ctx.rotate(-o.angle * RAD * 0.65);
      box(-w / 2, -h, w, h, P.clay, colors.blue, 2);
      circle(0, -h / 2, 9, colors.red, null);
      line(0, -h / 2, 0, 30, colors.red, 2, [7, 4]);
      ctx.restore();
      line(cx - 250, base, cx + 250, base, colors.ink, 3);
      arc(cx, base, 60, Math.PI, Math.PI + o.angle * RAD, colors.red, 3);
      text("θ = " + n(o.angle) + "°", 760, 230, 28, colors.lapis, "center", 700);
      label(
        L("宽 / 高", "Width / height") + " = " + n(p.width / p.height),
        760,
        270,
      );
      break;
    }
    case "string":
    case "beats":
    case "tuning": {
      const string = lab.id === "string",
        beats = lab.id === "beats",
        fq = string ? o.frequency : beats ? p.a : o.frequency,
        target = string
          ? options.detuned
            ? fq * 1.1
            : fq
          : beats
            ? p.b
            : tuningComparison(p, o).equal,
        diff = Math.abs(target - fq),
        phase = animate ? t * 4 : 0;
      title(
        string ? "纸人应弦" : "律吕与拍频",
        string ? "Sympathetic string and paper figure" : "Tuning and beats",
        string
          ? "受迫振动响应示意 · 合成拨弦"
          : "真实合成音频，波形时间轴归一化",
        string
          ? "Driven-oscillator illustration · synthesized pluck"
          : "Real synthesized audio; waveform time axis is normalized",
      );
      const active = animate && (options.playing ?? false),
        amplitude = beats
          ? Math.abs(Math.cos(Math.PI * diff * t))
          : string
            ? resonanceResponse(fq, target)
            : 1,
        swing = active ? amplitude * Math.sin(phase * 2.5) : 0;
      line(43, 148, 917, 148, colors.line, 1);
      line(43, 295, 917, 295, colors.line, 1);
      wave(D, 5, phase, 148, active ? 35 : 2, colors.red);
      wave(
        D,
        5 * (target / fq),
        (phase * target) / fq,
        295,
        active ? 30 * amplitude : 2,
        colors.blue,
      );
      for (const yy of [148, 295]) {
        box(44, yy - 22, 20, 44, P.clay, colors.gold);
        box(896, yy - 22, 20, 44, P.clay, colors.gold);
      }
      paper(480, 258 - (active ? 35 * Math.abs(swing) : 0), swing * 0.25, 1.4);
      text(n(fq, 2) + " Hz", 117, 100, 20, colors.red);
      text(n(target, 2) + " Hz", 117, 246, 20, colors.blue);
      label(
        string
          ? L("同频 / 偏频纸人响应", "Same / detuned resonance")
          : beats
            ? L("拍频", "Beat frequency") + ` ${n(diff, 1)} Hz`
            : L("平均律音分差", "Equal temperament cents") +
              ` ${n(tuningComparison(p, o).cents, 3)} ¢`,
        480,
        409,
      );
      break;
    }
    case "inverseSquare": {
      title(
        "距离衰减",
        "Inverse-square falloff",
        "理想点光源，无阴影遮挡",
        "Ideal point source, no obstruction",
      );
      const cx = 130,
        cy = 230;
      circle(cx, cy, 26, P.moonlight, colors.gold, 2);
      for (let a = -0.75; a <= 0.751; a += 0.15)
        line(cx + 26, cy, 440, cy + Math.tan(a) * 145, colors.gold, 2);
      for (let j = 1; j <= 3; j++)
        arc(cx, cy, j * 90, -0.85, 0.85, colors.blue, 1);
      label(
        L("扩散面积随距离平方增长", "Area grows with distance squared"),
        250,
        405,
      );
      const max = Math.max(1, o.lux * 1.5, p.intensity / 0.04),
        g = graph(
          (x) => p.intensity / x ** 2,
          0.2,
          5,
          0,
          max,
          520,
          100,
          380,
          275,
        );
      circle(g.x(p.distance), g.y(o.lux), 5, colors.red, null);
      label(n(o.lux, 2) + " lx @ " + p.distance + " m", 710, 408);
      break;
    }
    case "solar":
    case "polar": {
      const sol = lab.id === "solar",
        cx = 310,
        cy = 235,
        r = 140;
      title(
        sol ? "太阳黄经与赤纬" : "天极与星位",
        sol
          ? "Solar longitude and declination"
          : "Celestial pole and star position",
        sol ? "倾斜黄道的理想几何" : "角坐标系示意",
        sol ? "Ideal tilted ecliptic" : "Illustrative angular coordinates",
      );
      for (let j = 1; j <= 4; j++)
        circle(cx, cy, (r * j) / 4, null, colors.line, 1.5);
      line(cx - r, cy, cx + r, cy, colors.muted, 1);
      line(cx, cy - r, cx, cy + r, colors.muted, 1);
      const a = (sol ? p.longitude : p.phase) * RAD,
        rr = sol ? r : Math.min(r, (r * p.radius) / 8),
        X = cx + rr * Math.cos(a),
        Y = cy - rr * Math.sin(a);
      pointer(cx, cy, X, Y, colors.red, 3);
      circle(X, Y, 10, colors.gold, colors.red);
      if (sol) {
        const g = graph(
          (x) => Math.asin(Math.sin(p.tilt * RAD) * Math.sin(x * RAD)) / RAD,
          0,
          360,
          -p.tilt,
          p.tilt,
          530,
          90,
          370,
          275,
        );
        circle(g.x(p.longitude), g.y(o.decl), 6, colors.red, null);
        label(L("赤纬", "Declination") + " " + n(o.decl) + "°", 705, 410);
      } else {
        text("x = " + n(o.x) + "°", 715, 170, 29, colors.ink);
        text("y = " + n(o.y) + "°", 715, 225, 29, colors.ink);
        text(
          L("角半径", "Angular distance") + " " + n(p.radius) + "°",
          715,
          300,
          20,
          colors.muted,
        );
      }
      break;
    }
    case "tides": {
      title(
        "潮高周期",
        "Tidal cycle",
        "单一理想余弦周期 · 非潮汐预报",
        "Single ideal cosine period, not a tide prediction",
      );
      const g = graph(
        (x) => p.amp * Math.cos((TAU * x) / 12.42),
        0,
        25,
        -p.amp,
        p.amp,
        86,
        102,
        788,
        278,
        colors.blue,
      );
      line(86, g.y(0), 874, g.y(0), colors.gold, 1, [5, 5]);
      line(g.x(p.hour), 102, g.x(p.hour), 380, colors.red, 2, [5, 5]);
      circle(g.x(p.hour), g.y(o.height), 7, colors.red, null);
      text(`t=${p.hour}h · h=${n(o.height)}m`, 480, 410, 22, colors.ink);
      break;
    }
    case "rainbow": {
      title(
        "入射与折射",
        "Incident and refracted rays",
        "斯涅尔律 · 单次折射",
        "Snell’s law · single refraction",
      );
      box(45, 75, 420, 155, P.paper, null);
      box(45, 230, 420, 170, P.blueSoft, null);
      line(45, 230, 465, 230, colors.blue, 4);
      line(255, 80, 255, 405, colors.muted, 2, [6, 4]);
      const a = p.angle * RAD,
        b = o.angleOut * RAD;
      pointer(
        255 - Math.sin(a) * 155,
        230 - Math.cos(a) * 155,
        255,
        230,
        colors.red,
        4,
      );
      pointer(
        255,
        230,
        255 + Math.sin(b) * 160,
        230 + Math.cos(b) * 160,
        colors.lapis,
        4,
      );
      arc(255, 230, 45, -Math.PI / 2 - a, -Math.PI / 2, colors.red, 2);
      arc(255, 230, 65, Math.PI / 2 - b, Math.PI / 2, colors.lapis, 2);
      label(L("空气", "Air"), 100, 100);
      label(L("介质", "Medium"), 105, 390);
      const g = graph(
        (x) => Math.asin(Math.sin(x * RAD) / p.index) / RAD,
        0,
        85,
        0,
        85,
        520,
        102,
        380,
        275,
      );
      line(g.x(0), g.y(0), g.x(85), g.y(85 / p.index), colors.gold, 2, [6, 5]);
      circle(g.x(p.angle), g.y(o.angleOut), 6, colors.red, null);
      label(
        L("石青曲线：精确值 · 金色虚线：小角近似", "Lapis: exact · Gold dashed: small angle"),
        710,
        408,
      );
      break;
    }
    case "baseline": {
      title(
        "基数和增幅",
        "Baseline and growth",
        "先辨增量、百分比、倍数",
        "Distinguish change, percent and ratio",
      );
      bars(
        D,
        [
          { label: L("基数", "Baseline"), value: p.before, color: colors.gold },
          { label: L("新值", "New value"), value: p.after, color: colors.lapis },
        ],
        Math.max(p.before, p.after),
        110,
        100,
        500,
        280,
      );
      text(
        (o.growth >= 0 ? "+" : "") + n(o.growth, 1) + "%",
        755,
        195,
        41,
        colors.red,
        "center",
        700,
      );
      text(n(o.ratio, 2) + " ×", 755, 255, 28, colors.blue);
      break;
    }
    case "perspective": {
      title(
        "一个视点与多个视点",
        "One viewpoint vs multiple viewpoints",
        "现代光学投影与宋画观照的图解对比",
        "Modern projection and an illustrative landscape comparison",
      );
      for (const x of [40, 505])
        box(x, 84, 415, 310, P.paper, colors.line, 4);
      const vx = 245,
        vy = 150;
      circle(vx, vy, 5, colors.red, null);
      for (let i = 0; i < 5; i++)
        line(vx, vy, 72 + i * 87, 375, colors.gold, 1);
      const sc = clamp(o.projected * 15, 12, 145);
      poly(
        [
          [245 - sc, 345],
          [245, 345 - sc],
          [245 + sc, 345],
        ],
        P.celadonDeep,
        colors.lapis,
      );
      label(L("固定投影", "Fixed projection"), 245, 410);
      for (let i = 0; i < 4; i++) {
        const xx = 550 + i * 91,
          yy = 335 - i * 42;
        poly(
          [
            [xx - 38, yy],
            [xx, yy - 65],
            [xx + 56, yy],
          ],
          i % 2 ? P.celadonMid : P.celadonSoft,
          colors.lapis,
        );
        circle(xx, yy - 75, 4, colors.red, null);
      }
      label(
        L("多处观察，示意构图", "Multi-view illustrative composition"),
        710,
        410,
      );
      break;
    }
    case "gnomon": {
      title(
        "圭表与日影",
        "Gnomon and shadow",
        "理想几何射线",
        "Ideal geometric ray",
      );
      const cx = 270,
        base = 370,
        s = 270 / Math.max(p.height, o.shadow, 1),
        h = p.height * s,
        sh = o.shadow * s;
      line(60, base, 890, base, colors.ink, 3);
      line(cx, base, cx, base - h, colors.lapis, 7);
      line(cx, base - h, cx + sh, base, colors.gold, 3);
      pointer(cx + sh, base - 10, cx, base - 10, colors.red, 3);
      line(cx + sh, base, cx + sh + 120, base, colors.muted, 1, [6, 5]);
      arc(cx + sh, base, 62, Math.PI, Math.PI + p.alt * RAD, colors.red, 2);
      text(n(p.alt, 1) + "°", cx + sh - 61, base - 20, 20, colors.red);
      label(L("影长", "Shadow") + " " + n(o.shadow, 2) + " m", 500, 412);
      text(
        "h=" + n(p.height, 2) + "m",
        cx - 55,
        base - h / 2,
        17,
        colors.muted,
      );
      break;
    }
    case "frustum": {
      title(
        "截锥体积",
        "Frustum volume",
        "精确积分与中截面近似",
        "Exact integration vs midpoint-area approximation",
      );
      const sc = 100 / Math.max(1, p.a, p.b),
        hh = clamp(p.h * 9, 40, 240),
        cx = 280,
        y = 320,
        ra = p.a * sc,
        rb = p.b * sc;
      poly(
        [
          [cx - ra, y],
          [cx - rb, y - hh],
          [cx + rb, y - hh],
          [cx + ra, y],
        ],
        P.porcelainBlue,
        colors.lapis,
        3,
      );
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, y, ra, ra * 0.28, 0, 0, TAU);
      ctx.strokeStyle = colors.blue;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, y - hh, rb, Math.max(1, rb * 0.28), 0, 0, TAU);
      ctx.fillStyle = P.clayLight;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      line(
        cx - (ra + rb) / 2,
        y - hh / 2,
        cx + (ra + rb) / 2,
        y - hh / 2,
        colors.red,
        3,
        [5, 3],
      );
      const approx = Math.PI * p.h * ((p.a + p.b) / 2) ** 2;
      bars(
        D,
        [
          { label: L("精确", "Exact"), value: o.volume },
          { label: L("近似", "Approx."), value: approx, color: colors.gold },
        ],
        Math.max(approx, o.volume),
        545,
        95,
        330,
        260,
      );
      break;
    }
    case "lever": {
      title(
        "衡器的质量矩",
        "Balance mass moments",
        "无摩擦理想静力平衡",
        "Ideal frictionless equilibrium",
      );
      const scale = 280 / Math.max(p.left, p.right),
        cx = 480,
        y = 236,
        x1 = cx - p.left * scale,
        x2 = cx + p.right * scale;
      poly(
        [
          [cx - 65, 355],
          [cx, 245],
          [cx + 65, 355],
        ],
        P.celadonMid,
        colors.lapis,
        3,
      );
      line(x1, y, x2, y, colors.ink, 9);
      for (const [x, m, col] of [
        [x1, p.mass, colors.red],
        [x2, o.mass2, colors.blue],
      ]) {
        line(x, y, x, y + 55, col, 3);
        const w = clamp(35 + Math.log1p(m) * 22, 40, 125);
        box(x - w / 2, y + 55, w, 62, P.paper, col);
        text(n(m, 2) + " kg", x, y + 86, 19, col, "center", 700);
      }
      label(
        L("左臂", "Left arm") + " " + p.left + "m",
        cx - (p.left * scale) / 2,
        209,
      );
      label(
        L("右臂", "Right arm") + " " + p.right + "m",
        cx + (p.right * scale) / 2,
        209,
      );
      text(
        L("两侧质量矩相等", "Mass moments equal") +
          " · " +
          n(p.mass * p.left, 2) +
          " kg·m",
        480,
        405,
        23,
        colors.lapis,
      );
      break;
    }
    case "flow": {
      title(
        "断面与均匀流",
        "Cross-section and uniform flow",
        "理想稳态流，不用于实际调度",
        "Ideal steady flow, not operational planning",
      );
      const width = clamp((p.width / 30) * 500, 50, 500),
        dep = clamp((p.depth / 5) * 210, 18, 210),
        cx = 305,
        base = 357;
      box(
        cx - width / 2 - 18,
        base - dep - 25,
        width + 36,
        dep + 25,
        P.stone,
        colors.gold,
        2,
      );
      box(cx - width / 2, base - dep, width, dep, colors.water, colors.blue);
      for (let j = 0; j < 4; j++) {
        const x =
          cx -
          width / 2 +
          ((j * 0.25 + (animate ? t * p.velocity * 0.04 : 0)) % 1) * width;
        pointer(
          x,
          base - dep / 2,
          x + Math.min(60, width / 3),
          base - dep / 2,
          colors.blue,
          2,
        );
      }
      text(
        L("断面", "Section") + " = " + n(p.width * p.depth, 2) + " m²",
        700,
        165,
        22,
        colors.ink,
      );
      text(
        L("理想流量", "Flow") + " = " + n(o.flow, 2) + " m³/s",
        700,
        225,
        24,
        colors.lapis,
        "center",
        700,
      );
      break;
    }
    case "weiqi": {
      title(
        "围棋盘面状态",
        "Go board configurations",
        "每格三态 · 非合法棋局计数",
        "Three states per point, not legal positions",
      );
      const N = Math.round(p.size),
        s = Math.min(15, 320 / Math.max(1, N - 1)),
        x0 = 250 - ((N - 1) * s) / 2,
        y0 = 232 - ((N - 1) * s) / 2;
      box(
        x0 - 20,
        y0 - 20,
        (N - 1) * s + 40,
        (N - 1) * s + 40,
        P.wood,
        colors.gold,
        7,
      );
      for (let i = 0; i < N; i++) {
        line(x0 + i * s, y0, x0 + i * s, y0 + (N - 1) * s, P.woodLine, 1);
        line(x0, y0 + i * s, x0 + (N - 1) * s, y0 + i * s, P.woodLine, 1);
      }
      for (let i = 0; i < Math.min(N * N, 18); i++) {
        const j = (i * 7 + Math.floor(i / 4) * 3) % (N * N),
          x = x0 + (j % N) * s,
          y = y0 + Math.floor(j / N) * s;
        circle(x, y, s * 0.36, i % 2 ? P.white : P.ink, colors.ink, 0.7);
      }
      const max = 300;
      line(520, 330, 895, 330, colors.ink, 2);
      for (let v of [0, 44, 80, 150, 200, 300]) {
        const X = 520 + (v / max) * 375;
        line(X, 314, X, 343, colors.muted, 1);
        text("10^" + v, X, 366, 13, colors.muted);
      }
      const X = 520 + clamp(o.statesLog10 / max, 0, 1) * 375;
      pointer(X, 226, X, 326, colors.red, 3);
      text(n(o.statesLog10, 2), X, 200, 19, colors.red);
      text(
        L("十进制位数", "Decimal digits") + " " + o.digits,
        700,
        140,
        27,
        colors.ink,
        "center",
        700,
      );
      break;
    }
    case "junliang": {
      title(
        "书院聚会茶点簿",
        "Civilian academy refreshment ledger",
        "固定聚会的静态算术",
        "Static arithmetic for a civilian gathering",
      );
      const count = Math.min(p.guests, 30),
        cols = 10;
      for (let j = 0; j < count; j++) {
        const x = 70 + (j % cols) * 35,
          y = 120 + Math.floor(j / cols) * 65;
        circle(x, y, 10, P.brass, colors.gold);
        line(x, y + 11, x, y + 30, colors.gold, 4);
      }
      text(L("来客", "Guests") + " " + p.guests, 240, 335, 21, colors.ink);
      bars(
        D,
        [
          { label: L("需要", "Required"), value: o.required },
          { label: L("备好", "Prepared"), value: p.stock, color: colors.gold },
        ],
        Math.max(o.required, p.stock),
        470,
        108,
        390,
        265,
      );
      text(
        L("余缺", "Balance") + " " + (o.balance >= 0 ? "+" : "") + o.balance,
        680,
        418,
        23,
        o.balance < 0 ? colors.red : colors.lapis,
      );
      break;
    }
    case "twelve_qi_cal": {
      title(
        "均值十二气历",
        "Mean Twelve-Qi calendar",
        "315°为约定起点 · 非天文节气",
        "315° convention · not an ephemeris",
      );
      const cx = 300,
        cy = 237,
        r = 145;
      for (let j = 0; j < 12; j++) {
        const a = -Math.PI / 2 + (j * TAU) / 12,
          b = a + TAU / 12,
          points = [[cx, cy]];
        for (let i = 0; i <= 16; i++) {
          const z = a + ((b - a) * i) / 16;
          points.push([cx + r * Math.cos(z), cy + r * Math.sin(z)]);
        }
        poly(
          points,
          [P.celadonSoft, P.goldSoft, P.plumSoft, P.blueSoft][Math.floor(j / 3)],
          j === o.month - 1 ? P.red : P.outline,
          j === o.month - 1 ? 3 : 1,
        );
        const z = (a + b) / 2;
        text(
          j + 1,
          cx + 116 * Math.cos(z),
          cy + 116 * Math.sin(z),
          19,
          j === o.month - 1 ? P.red : P.ink,
          "center",
          j === o.month - 1 ? 700 : 500,
        );
      }
      // Seasonal fields and a separate selected arc keep the active month
      // clear even where adjacent sectors share a border.
      const activeStart = -Math.PI / 2 + (o.month - 1) * TAU / 12;
      arc(cx, cy, r, activeStart, activeStart + TAU / 12, P.red, 4);
      const seasons = [
        [P.celadonSoft, P.celadon, L("春", "Spring")],
        [P.goldSoft, P.gold, L("夏", "Summer")],
        [P.plumSoft, P.plum, L("秋", "Autumn")],
        [P.blueSoft, P.lapis, L("冬", "Winter")],
      ];
      seasons.forEach(([field, ink, name], i) => {
        const xx = 125 + i * 94;
        box(xx, 408, 14, 14, field, ink, 2);
        text(name, xx + 20, 415, 14, ink, "left", 600);
      });
      const a = (o.elapsed / 365.2422) * TAU - Math.PI / 2;
      pointer(
        cx,
        cy,
        cx + 138 * Math.cos(a),
        cy + 138 * Math.sin(a),
        colors.red,
        4,
      );
      circle(cx, cy, 8, colors.gold, null);
      text(
        `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`,
        710,
        145,
        30,
        colors.ink,
        "center",
        700,
      );
      text(
        `${o.modelYear} · ${L(...termNames[o.month - 1])} · ${L("第", "day ")}${o.day}${L("日", "")}`,
        710,
        205,
        22,
        colors.lapis,
      );
      text(
        n(o.solarLongitude, 2) + "°",
        710,
        275,
        30,
        colors.red,
        "center",
        700,
      );
      label(L("均匀黄经", "Uniform mean longitude"), 710, 320);
      break;
    }
    case "water_clock": {
      title(
        "水斗 · 节拍 · 复位",
        "Fill · tick · reset",
        "理想等容积水钟示意 · 非古器复原",
        "Ideal constant-volume clock, not a historical reconstruction",
      );
      const sim = animate ? p.elapsed + t : p.elapsed,
        period = o.period,
        ticks = Math.floor(sim / period + 1e-12),
        frac = clamp(sim / period - ticks, 0, 1),
        cx = 620,
        cy = 245,
        r = 128;
      for (let i = 0; i < 10; i++) {
        const a = (i * TAU) / 10 + (ticks * TAU) / 10;
        line(
          cx,
          cy,
          cx + Math.cos(a) * r,
          cy + Math.sin(a) * r,
          colors.gold,
          5,
        );
        box(
          cx + Math.cos(a) * r - 10,
          cy + Math.sin(a) * r - 10,
          20,
          20,
          P.wood,
          colors.gold,
        );
      }
      circle(cx, cy, r, null, colors.gold, 7);
      circle(cx, cy, 20, colors.blue, null);
      box(110, 112, 236, 230, P.paper, colors.blue, 4);
      box(118, 333 - frac * 210, 220, frac * 210, colors.water, null, 2);
      line(230, 77, 230, 110, colors.blue, 4);
      circle(230, 85 + ((t * 32) % 26), 5, colors.blue, null);
      line(336, 310, 492, 310, colors.lapis, 4);
      line(492, 310, 515, 290, colors.lapis, 4);
      text(
        L("动画节拍", "Animation ticks") + " " + ticks,
        620,
        408,
        20,
        colors.ink,
      );
      text(n(frac * 100, 0) + "%", 230, 371, 24, colors.blue);
      break;
    }
    default:
      text(lab.title, 480, 220, 24);
  }
}
