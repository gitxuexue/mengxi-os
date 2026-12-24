import { VISUAL_PALETTE as P } from "../share/visual-palette.mjs";

const rad = (x) => (x * Math.PI) / 180,
  deg = (x) => (x * 180) / Math.PI;
const mod = (x, m) => ((x % m) + m) % m;
// Exact integer count and mean solar-year date conversion are stable APIs.
const whole = (p, key) => {
  if (!Number.isInteger(p[key])) throw Error("Integer required: " + key);
  return p[key];
};
export function exactWeiQi(size) {
  if (!Number.isInteger(size) || size < 2 || size > 25)
    throw Error("Board size");
  return (3n ** BigInt(size * size)).toString();
}
export function twelveQiDate(year, month, day) {
  if (
    ![year, month, day].every(Number.isInteger) ||
    year < 1901 ||
    year > 2099 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  )
    throw Error("Invalid calendar date");
  const civil = new Date(Date.UTC(year, month - 1, day));
  if (civil.getUTCMonth() !== month - 1 || civil.getUTCDate() !== day)
    throw Error("Invalid calendar date");
  const y = 365.2422,
    offset = (civil.getTime() - Date.UTC(2000, 1, 4)) / 86400000,
    cycle = Math.floor(offset / y),
    elapsed = offset - cycle * y,
    segment = y / 12,
    month0 = Math.min(11, Math.floor(elapsed / segment));
  return {
    modelYear: 2000 + cycle,
    month: month0 + 1,
    day: Math.floor(elapsed - month0 * segment) + 1,
    solarLongitude: mod(315 + (elapsed / y) * 360, 360),
    elapsed,
  };
}
const kernels = {
  printing: (p) => {
    const total = p.setup + p.copies * p.print;
    return { total, per: total / p.copies };
  },
  declination: (p) => ({ magnetic: mod(p.heading - p.delta, 360) }),
  pinhole: (p) => ({
    image: (-p.height * p.v) / p.u,
    magnification: p.v / p.u,
  }),
  moon: (p) => ({
    lit: (100 * (1 - Math.cos((2 * Math.PI * p.day) / 29.53059))) / 2,
    angle: (360 * p.day) / 29.53059,
  }),
  layers: (p) => ({ count: (p.n * (p.n + 1) * (2 * p.n + 1)) / 6 }),
  segment: (p) => ({
    area: (p.radius ** 2 * (rad(p.theta) - Math.sin(rad(p.theta)))) / 2,
    arc: p.radius * rad(p.theta),
  }),
  density: (p) => ({ density: p.mass / p.volume }),
  erosion: (p) => ({ depth: (p.rate * p.years) / 1000 }),
  waterlock: (p) => {
    const level = (p.a * p.h1 + p.b * p.h2) / (p.a + p.b);
    return { level, exchange: Math.abs(p.a * (p.h1 - level)) };
  },
  stability: (p) => ({ angle: deg(Math.atan(p.width / (2 * p.height))) }),
  string: (p) => ({
    frequency: Math.sqrt(p.tension / p.density) / (2 * p.length),
  }),
  inverseSquare: (p) => ({ lux: p.intensity / p.distance ** 2 }),
  solar: (p) => ({
    decl: deg(Math.asin(Math.sin(rad(p.tilt)) * Math.sin(rad(p.longitude)))),
    sector: Math.floor(p.longitude / 15),
  }),
  polar: (p) => ({
    x: p.radius * Math.cos(rad(p.phase)),
    y: p.radius * Math.sin(rad(p.phase)),
  }),
  tides: (p) => ({ height: p.amp * Math.cos((2 * Math.PI * p.hour) / 12.42) }),
  rainbow: (p) => ({
    angleOut: deg(Math.asin(Math.sin(rad(p.angle)) / p.index)),
  }),
  baseline: (p) => ({
    growth: (p.after / p.before - 1) * 100,
    ratio: p.after / p.before,
  }),
  perspective: (p) => ({ projected: (p.focal * p.height) / p.distance }),
  tuning: (p) => {
    const r = 1.5 ** p.steps;
    const ratio = r / 2 ** Math.floor(Math.log2(r));
    return { frequency: p.base * ratio, ratio };
  },
  beats: (p) => ({ beat: Math.abs(p.a - p.b) }),
  gnomon: (p) => ({ shadow: p.height / Math.tan(rad(p.alt)) }),
  frustum: (p) => ({
    volume: (Math.PI * p.h * (p.a * p.a + p.a * p.b + p.b * p.b)) / 3,
  }),
  lever: (p) => ({ mass2: (p.mass * p.left) / p.right }),
  flow: (p) => ({ flow: p.width * p.depth * p.velocity }),
  weiqi: (p) => {
    const n = whole(p, "size"),
      log = n * n * Math.log10(3),
      d = Math.floor(log);
    return { statesLog10: log, digits: d + 1, mantissa: 10 ** (log - d) };
  },
  junliang: (p) => {
    const guests = whole(p, "guests"),
      servings = whole(p, "servings"),
      stock = whole(p, "stock"),
      required = guests * servings;
    return {
      required,
      balance: stock - required,
      coverage: Math.min(100, (stock / required) * 100),
    };
  },
  twelve_qi_cal: (p) =>
    twelveQiDate(whole(p, "year"), whole(p, "month"), whole(p, "day")),
  water_clock: (p) => {
    const period = p.volume / p.rate,
      ticks = Math.floor((p.elapsed * p.rate) / p.volume + 1e-12),
      fill = Math.max(
        0,
        Math.min(p.volume, p.elapsed * p.rate - ticks * p.volume),
      );
    return { period, ticks, fill, phase: (fill / p.volume) * 100 };
  },
};
export function computeLab(lab, params = {}) {
  const p = {};
  if (Object.keys(params).some((k) => !lab.params.some((m) => m.key === k)))
    throw Error("未知参数");
  for (const meta of lab.params) {
    const v = params[meta.key] ?? meta.default;
    if (
      typeof v !== "number" ||
      !Number.isFinite(v) ||
      v < meta.min ||
      v > meta.max
    )
      throw Error("超出实验参数范围：" + meta.label);
    p[meta.key] = v;
  }
  if (!kernels[lab.id]) throw Error("未知模型");
  const result = kernels[lab.id](p);
  if (Object.values(result).some((x) => !Number.isFinite(x)))
    throw Error("非有限结果");
  return result;
}
export function renderViz(lab, p, result, language = "zh") {
  const L = (zh, en) => (language === "en" ? en : zh);
  const s = (text, x, y, size = 12) =>
    `<text x="${x}" y="${y}" text-anchor="middle" fill="${P.muted}" font-size="${size}">${text}</text>`;
  const line = (a, b, c, d, stroke = P.lapis, width = 2) =>
    `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="${stroke}" stroke-width="${width}"/>`;
  const circle = (x, y, r, fill = P.lapis, st = "none") =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${st}"/>`;
  let body = "";
  switch (lab.visual) {
    case "compass": {
      const c = 160,
        y = 120,
        rx = 80;
      body += circle(c, y, rx, P.blueSoft, P.lapis) + circle(c, y, 4);
      for (let i = 0; i < 12; i++) {
        const a = rad(i * 30);
        body += line(
          c + Math.sin(a) * 72,
          y - Math.cos(a) * 72,
          c + Math.sin(a) * 79,
          y - Math.cos(a) * 79,
        );
      }
      body +=
        s(L("北 N", "N"), c, 29) +
        s(L("东 E", "E"), 254, y + 5) +
        s(L("南 S", "S"), c, 220) +
        s(L("西 W", "W"), 68, y + 5);
      for (const [angle, color] of [
        [p.heading, P.red],
        [result.magnetic, P.lapis],
      ]) {
        const a = rad(angle);
        body +=
          line(c, y, c + Math.sin(a) * 67, y - Math.cos(a) * 67, color, 4) +
          circle(c + Math.sin(a) * 67, y - Math.cos(a) * 67, 4, color);
      }
      body += s(
        L("朱砂：真航向　石青：磁航向", "Red: true / lapis: magnetic"),
        160,
        238,
        10,
      );
      break;
    }
    case "moon": {
      const frac = result.lit / 100,
        phase = rad(result.angle),
        wax = p.day <= 29.53059 / 2;
      body += circle(160, 120, 79, P.night, P.lapis);
      if (frac >= 0.9999) body += circle(160, 120, 78, P.moonlight);
      else if (frac > 0.0001) {
        const rx = Math.max(0.001, Math.abs(Math.cos(phase)) * 78),
          outerSweep = wax ? 1 : 0,
          innerSweep = wax
            ? Math.cos(phase) < 0
              ? 1
              : 0
            : Math.cos(phase) < 0
              ? 0
              : 1;
        body += `<path d="M160 42 A78 78 0 0 ${outerSweep} 160 198 A${rx} 78 0 0 ${innerSweep} 160 42Z" fill="${P.moonlight}"/>`;
      }
      body += s(
        L("可见明亮比例 ", "Illuminated fraction ") +
          result.lit.toFixed(1) +
          "%",
        160,
        229,
      );
      break;
    }
    case "polar": {
      for (const r of [32, 64, 96])
        body += circle(160, 120, r, "none", P.outline);
      body +=
        line(160, 16, 160, 224, P.outline, 1) +
        line(56, 120, 264, 120, P.outline, 1) +
        circle(160, 120, 4, P.gold);
      const x = 160 + result.x * 12,
        y = 120 - result.y * 12;
      body += line(160, 120, x, y, P.red) + circle(x, y, 7, P.red);
      body +=
        s(L("天极", "Celestial pole"), 160, 111) +
        s(L("观测星位置", "Star position"), x, Math.max(12, y - 11));
      break;
    }
    case "wave": {
      const vals = [];
      for (let i = 0; i <= 240; i++) {
        let a = (i / 240) * 2 * Math.PI * 3,
          y = Math.sin(a);
        if (lab.id === "beats")
          y =
            (Math.sin(a * 5) +
              Math.sin(a * (5 + Math.min(4, result.beat / 30)))) /
            2;
        if (lab.id === "tides") y = Math.cos((i / 240) * 4 * Math.PI);
        vals.push((40 + i).toFixed(1) + "," + (120 - 55 * y).toFixed(1));
      }
      body +=
        line(31, 120, 289, 120, P.outline, 1) +
        line(40, 35, 40, 205, P.outline, 1) +
        `<polyline points="${vals.join(" ")}" fill="none" stroke="${P.red}" stroke-width="3"/>`;
      body += s(
        L(
          "波形示意 · 横轴按示意周期归一化",
          "Illustrative waveform · normalized period",
        ),
        160,
        223,
        10,
      );
      break;
    }
    case "optics": {
      const x = 160;
      body +=
        line(20, 120, 300, 120, P.outline, 1) +
        line(160, 35, 160, 105, P.lapis, 5) +
        line(160, 135, 160, 205, P.lapis, 5);
      const a = Math.min(72, 22 + (p.height ?? p.angle ?? p.alt ?? 6) * 2),
        b = Math.max(
          10,
          Math.min(
            66,
            (a * (p.v ?? p.distance ?? 1)) / (p.u ?? p.distance ?? 3),
          ),
        );
      body +=
        line(56, 120, 56, 120 - a, P.red, 4) +
        line(264, 120, 264, 120 + b, P.lapis, 4) +
        line(56, 120 - a, x, 120, P.gold, 2) +
        line(x, 120, 264, 120 + b, P.gold, 2) +
        line(56, 120, x, 120, P.gold, 1);
      if (lab.id === "rainbow") {
        const inc = rad(p.angle),
          out = rad(result.angleOut);
        body =
          line(20, 120, 300, 120, P.lapis, 3) +
          line(160, 22, 160, 216, P.outline, 1) +
          line(
            160 - Math.sin(inc) * 98,
            120 - Math.cos(inc) * 98,
            160,
            120,
            P.red,
            3,
          ) +
          line(
            160,
            120,
            160 + Math.sin(out) * 100,
            120 + Math.cos(out) * 100,
            P.gold,
            3,
          ) +
          s(L("空气 / 水滴介质边界", "Air / water interface"), 160, 110, 10);
      }
      if (lab.id === "gnomon") {
        const shadow = Math.min(180, Math.max(10, result.shadow * 20));
        body =
          line(32, 190, 300, 190, P.lapis, 2) +
          line(95, 190, 95, 60, P.lapis, 4) +
          line(95, 60, 95 + shadow, 190, P.gold, 3) +
          line(95, 195, 95 + shadow, 195, P.red, 3) +
          s(
            L("竿高与影长（示意比例）", "Gnomon and shadow (illustrative)"),
            160,
            220,
          );
      } else if (lab.id !== "rainbow")
        body += s(
          L("几何光路示意 · 不按比例", "Idealized optical path · not to scale"),
          160,
          229,
        );
      break;
    }
    case "layers": {
      const n =
        lab.id === "layers" ? Math.min(12, Math.max(1, Math.round(p.n))) : 8;
      for (let k = 0; k < n; k++) {
        const width = (k + 1) * 20;
        body += `<rect x="${160 - width / 2}" y="${43 + k * (160 / n)}" width="${width}" height="${Math.max(2, 160 / n - 3)}" rx="2" fill="${k % 2 ? P.celadonSoft : P.celadonMid}" stroke="${P.outline}"/>`;
      }
      body += s(
        lab.id === "layers"
          ? L("层数示意（最多显示12层）", "Layers (up to 12 shown)")
          : L("体积与层叠示意", "Volume and layers"),
        160,
        225,
        11,
      );
      break;
    }
    case "circle": {
      body += circle(160, 120, 83, P.blueSoft, P.lapis);
      const theta = p.theta ?? p.longitude ?? 90;
      const a = rad(theta - 90);
      const x = 160 + 83 * Math.cos(a),
        y = 120 + 83 * Math.sin(a);
      body +=
        (theta >= 359.999
          ? circle(160, 120, 83, P.brassLight)
          : `<path d="M160 37 A83 83 0 ${theta > 180 ? 1 : 0} 1 ${x} ${y} L160 37Z" fill="${P.brassLight}" opacity=".65"/>`) +
        line(160, 120, 160, 37, P.lapis) +
        line(160, 120, x, y, P.lapis);
      body += s(theta.toFixed(0) + "°", 160, 225);
      break;
    }
    case "water": {
      const h1 = lab.id === "waterlock" ? p.h1 / 6 : p.depth / 5,
        h2 = lab.id === "waterlock" ? p.h2 / 6 : p.velocity / 3;
      for (const [x, h] of [
        [32, h1],
        [184, h2],
      ])
        body += `<rect x="${x}" y="45" width="104" height="150" rx="4" fill="none" stroke="${P.lapis}" stroke-width="2"/><rect x="${x + 3}" y="${192 - 142 * h}" width="98" height="${142 * h}" fill="${P.water}" opacity=".85"/>`;
      if (lab.id === "waterlock") {
        const y = 192 - (142 * result.level) / 6;
        body += line(20, y, 300, y, P.red, 2);
      }
      body += s(L("水量与水位 · 示意", "Water volume and level"), 160, 224);
      break;
    }
    case "stability":
      body +=
        `<rect x="108" y="57" width="104" height="155" fill="${P.clay}" stroke="${P.lapis}" stroke-width="3"/>` +
        line(74, 212, 246, 212, P.lapis, 4) +
        circle(160, 115, 7, P.red) +
        line(160, 115, 216, 212, P.red, 2) +
        s(L("理想重心投影", "Ideal center projection"), 160, 43) +
        s(result.angle.toFixed(1) + "°", 160, 231);
      break;
    case "print": {
      const words = Array.from("梦溪笔谈格物致知");
      for (let i = 0; i < words.length; i++) {
        const x = 48 + (i % 4) * 57,
          y = 35 + Math.floor(i / 4) * 62;
        body +=
          `<rect x="${x}" y="${y}" width="49" height="51" rx="3" fill="${P.clayLight}" stroke="${P.gold}"/>` +
          s(words[i], x + 24, y + 33, 22);
      }
      body +=
        s(L("字印模块 → 重复排版", "Reusable type modules"), 160, 184) +
        s(
          L("印数 ", "Copies ") +
            p.copies +
            L(" · 总时间 ", " · Total time ") +
            result.total.toFixed(1) +
            " min",
          160,
          212,
        );
      break;
    }
    default: {
      const values = Object.values(result),
        max = Math.max(1, ...values.map(Math.abs));
      for (let i = 0; i < values.length; i++) {
        const width = (200 * Math.abs(values[i])) / max;
        body +=
          `<rect x="48" y="${35 + i * 85}" width="224" height="28" rx="3" fill="${P.blueSoft}"/><rect x="48" y="${35 + i * 85}" width="${Math.max(1, width)}" height="28" rx="3" fill="${i % 2 ? P.gold : P.lapis}"/>` +
          s(values[i].toFixed(2), 160, 85 + i * 85, 14);
      }
      body += s(
        L(
          "结果归一化示意，实际数值见下方",
          "Normalized display; see computed values",
        ),
        160,
        224,
        11,
      );
      break;
    }
  }
  return `<svg viewBox="0 0 320 242" width="960" height="726" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${lab.title}${L("参数图示", " parameter illustration")}">${body}</svg>`;
}
