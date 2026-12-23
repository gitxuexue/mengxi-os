// Pure teaching-model diagnostics and comparison functions. The original kernel
// outputs are unchanged, including units and IDs. These comparisons are additive.
const RAD = Math.PI / 180;
const TAU = 2 * Math.PI;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const err = (approx, exact) =>
  exact === 0 ? null : (100 * (approx - exact)) / Math.abs(exact);
export function printingSchedule(p) {
  const batch = Math.ceil(p.copies / 50),
    end = [],
    ready = [];
  let serial = 0;
  for (let i = 0; i < batch; i++) {
    const count = Math.min(50, p.copies - i * 50),
      duration = count * p.print;
    serial += p.setup + duration;
    ready[i] = Math.max(i ? ready[i - 1] : 0, i > 1 ? end[i - 2] : 0) + p.setup;
    end[i] = Math.max(ready[i], i ? end[i - 1] : 0) + duration;
  }
  return {
    serial,
    parallel: end.at(-1),
    ready,
    end,
    gain: serial - end.at(-1),
  };
}
export function segmentComparison(p, out) {
  const angle = p.theta * RAD,
    d = 2 * p.radius,
    chord = d * Math.sin(angle / 2),
    rise = p.radius * (1 - Math.cos(angle / 2));
  const approx = chord + (2 * rise ** 2) / d;
  return {
    chord,
    rise,
    exact: out.arc,
    approx: p.theta <= 180 ? approx : null,
    error: p.theta <= 180 ? err(approx, out.arc) : null,
  };
}
export function tuningComparison(p, out) {
  const semitones = Math.round(12 * Math.log2(out.ratio));
  const equal = p.base * 2 ** (semitones / 12);
  return { equal, cents: 1200 * Math.log2(out.frequency / equal), semitones };
}
export function resonanceResponse(drive, target, damping = 0.035) {
  const ratio = drive / Math.max(1e-9, target);
  return clamp(
    (2 * damping) /
      Math.sqrt((1 - ratio ** 2) ** 2 + (2 * damping * ratio) ** 2),
    0,
    1,
  );
}
export function mirrorImage(u, height, f = 30) {
  // Paraxial, non-operational demonstration; no illumination intensity or heating.
  if (Math.abs(u - f) < 1e-7)
    return {
      kind: "parallel",
      distance: null,
      magnification: null,
      height: null,
    };
  const distance = (f * u) / (u - f),
    magnification = -distance / u;
  return {
    kind: distance > 0 ? "real" : "virtual",
    distance,
    magnification,
    height: height * magnification,
  };
}
export function diagnosticRows(lab, p, o, lang = "zh") {
  const L = (zh, en) => (lang === "en" ? en : zh);
  const row = (zh, en, value, unit = "", note = "") => ({
    label: L(zh, en),
    value,
    unit,
    note,
  });
  switch (lab.id) {
    case "printing": {
      const q = printingSchedule(p);
      return [
        row("串行分版", "Serial batches", q.serial, "min"),
        row("双版理想并行", "Ideal two-plate pipeline", q.parallel, "min"),
        row(
          "并行节省",
          "Pipeline time saved",
          q.gain,
          "min",
          L("每版最多50份的假设", "Hypothetical batches of at most 50"),
        ),
      ];
    }
    case "declination":
      return [
        row("方向差", "Heading difference", p.delta, "°"),
        row(
          "磁航向",
          "Magnetic heading",
          o.magnetic,
          "°",
          L(
            "原典记微偏东，无精确度数",
            "The historical account gives no exact angle",
          ),
        ),
      ];
    case "pinhole": {
      const m = mirrorImage(p.u, p.height);
      return [
        row("小孔倒像", "Pinhole image", o.image, "cm"),
        row(
          "凹镜图解像距",
          "Illustrative concave-mirror image distance",
          m.distance ?? L("平行光线", "Parallel rays"),
          m.distance === null ? "" : "cm",
          m.kind === "parallel"
            ? ""
            : L(
                "焦距固定为30图解单位",
                "Illustrative focal length fixed at 30 units",
              ),
        ),
        row(
          "像的性质",
          "Image type",
          m.kind === "parallel"
            ? L("焦点", "At focus")
            : m.kind === "real"
              ? L("实像倒立", "Real inverted")
              : L("虚像正立", "Virtual upright"),
        ),
      ];
    }
    case "moon":
      return [
        row("亮面", "Illuminated disc", o.lit, "%"),
        row("暗面", "Dark disc", 100 - o.lit, "%"),
        row("周期进度", "Cycle progress", (100 * p.day) / 29.53059, "%"),
      ];
    case "layers": {
      const approx = p.n ** 3 / 3;
      return [
        row("精确离散和", "Exact discrete sum", o.count, L("件", "items")),
        row(
          "连续积分近似",
          "Continuum approximation",
          approx,
          L("件", "items"),
        ),
        row(
          "相对误差",
          "Relative error",
          err(approx, o.count),
          "%",
          L(
            "古文算例2至12，共649件",
            "Historical example sizes 2–12 totals 649",
          ),
        ),
      ];
    }
    case "segment": {
      const q = segmentComparison(p, o);
      return [
        row("弦长", "Chord", q.chord, "cm"),
        row("矢高", "Sagitta", q.rise, "cm"),
        row("精确弧长", "Exact arc", q.exact, "cm"),
        row(
          "教学近似 c+2h²/d",
          "Illustrative c+2h²/d",
          q.approx ?? L("仅小弧示意", "Minor arcs only"),
          "cm",
        ),
        row(
          "相对误差",
          "Relative error",
          q.error ?? "—",
          "%",
          L(
            "古文直径10、矢2的例数另记8.4步；不等同此近似",
            "Source example records 8.4 paces for diameter 10 and rise 2; not identical to this approximation",
          ),
        ),
      ];
    }
    case "density":
      return [
        row("样品密度", "Sample density", o.density, "g/mL"),
        row(
          "相对水密度（1.0示意）",
          "Difference from nominal water density",
          o.density - 1,
          "g/mL",
        ),
      ];
    case "erosion":
      return [
        row("恒定速率结果", "Constant-rate result", o.depth, "m"),
        row(
          "示意减速模型",
          "Illustrative declining-rate result",
          (o.depth * (1 - Math.exp(-p.years / 5000))) / (p.years / 5000),
          "m",
          L(
            "第二模型仅用于敏感性比较",
            "Second curve is for sensitivity comparison only",
          ),
        ),
      ];
    case "waterlock": {
      const initial = p.a * p.h1 + p.b * p.h2,
        final = (p.a + p.b) * o.level;
      return [
        row("初始水体积", "Initial water volume", initial, "m³"),
        row("平衡水体积", "Equilibrium water volume", final, "m³"),
        row("守恒差", "Conservation residual", final - initial, "m³"),
      ];
    }
    case "stability":
      return [
        row("临界倾角", "Critical tilt", o.angle, "°"),
        row("宽高比", "Width / height", p.width / p.height, "×"),
      ];
    case "string":
      return [
        row("合成目标基频", "Target fundamental", o.frequency, "Hz"),
        row(
          "同频理想响应",
          "Ideal response at resonance",
          resonanceResponse(o.frequency, o.frequency) * 100,
          "%",
        ),
        row(
          "偏高10%弦响应",
          "Response of 10% higher string",
          resonanceResponse(o.frequency, o.frequency * 1.1) * 100,
          "%",
        ),
      ];
    case "inverseSquare":
      return [
        row("选中距离照度", "Illuminance at selected distance", o.lux, "lx"),
        row("两倍距离照度", "At twice the distance", o.lux / 4, "lx"),
      ];
    case "solar":
      return [
        row("太阳赤纬", "Solar declination", o.decl, "°"),
        row("最大倾角范围", "Maximum obliquity", p.tilt, "°"),
      ];
    case "polar":
      return [
        row("角距离", "Angular distance", Math.hypot(o.x, o.y), "°"),
        row(
          "几何残差",
          "Geometric radius residual",
          Math.hypot(o.x, o.y) - p.radius,
          "°",
        ),
      ];
    case "tides":
      return [
        row("选中时刻", "Selected tide height", o.height, "m"),
        row("理想周期", "Ideal period", 12.42, "h"),
      ];
    case "rainbow": {
      const approx = p.angle / p.index;
      return [
        row("精确折射角", "Snell refraction", o.angleOut, "°"),
        row("小角近似 θ/n", "Small-angle approximation θ/n", approx, "°"),
        row("相对误差", "Relative error", err(approx, o.angleOut) ?? "—", "%"),
      ];
    }
    case "baseline":
      return [
        row("增量", "Change", p.after - p.before),
        row("增长率", "Percentage increase", o.growth, "%"),
        row("倍数", "Ratio", o.ratio, "×"),
      ];
    case "perspective":
      return [
        row("单点投影", "Single-view projected height", o.projected, "cm"),
        row(
          "两倍物距的投影",
          "Projection at twice distance",
          o.projected / 2,
          "cm",
        ),
      ];
    case "tuning": {
      const q = tuningComparison(p, o);
      return [
        row("三分损益式频率", "Stacked-fifth frequency", o.frequency, "Hz"),
        row("最近平均律频率", "Nearest equal temperament pitch", q.equal, "Hz"),
        row("音分差", "Cents difference", q.cents, "¢"),
      ];
    }
    case "beats":
      return [
        row("拍频", "Beat frequency", o.beat, "Hz"),
        row(
          "拍频周期",
          "Beat period",
          o.beat ? 1 / o.beat : L("无拍频", "No beating"),
          "s",
        ),
      ];
    case "gnomon":
      return [
        row("影长", "Shadow length", o.shadow, "m"),
        row("相似三角形比", "Shadow / height", o.shadow / p.height, "×"),
      ];
    case "frustum": {
      const approx = Math.PI * p.h * ((p.a + p.b) / 2) ** 2;
      return [
        row("精确体积", "Exact volume", o.volume, "cm³"),
        row("中截面近似", "Midsection approximation", approx, "cm³"),
        row("相对误差", "Relative error", err(approx, o.volume), "%"),
      ];
    }
    case "lever":
      return [
        row("左侧质量矩", "Left mass moment", p.mass * p.left, "kg·m"),
        row("右侧质量矩", "Right mass moment", o.mass2 * p.right, "kg·m"),
      ];
    case "flow":
      return [
        row("断面面积", "Cross-sectional area", p.width * p.depth, "m²"),
        row("均匀流量", "Uniform volume flow", o.flow, "m³/s"),
      ];
    case "weiqi":
      return [
        row("十进对数", "log₁₀ S", o.statesLog10),
        row("精确十进制位数", "Exact decimal digits", o.digits),
      ];
    case "junliang":
      return [
        row(
          "聚会所需",
          "Required refreshments",
          o.required,
          L("份", "portions"),
        ),
        row("账面余缺", "Accounting balance", o.balance, L("份", "portions")),
        row("满足率", "Coverage", o.coverage, "%"),
      ];
    case "twelve_qi_cal":
      return [
        row("均值年内日数", "Elapsed mean-year days", o.elapsed, "d"),
        row("平均气月长度", "Mean month length", 365.2422 / 12, "d"),
        row(
          "均匀太阳黄经",
          "Uniform ecliptic longitude",
          o.solarLongitude,
          "°",
        ),
      ];
    case "water_clock":
      return [
        row("理想节拍周期", "Ideal tick period", o.period, "s"),
        row("完整节拍数", "Completed ticks", o.ticks),
        row("水斗完成比例", "Bucket fill", o.phase, "%"),
      ];
    default:
      return [];
  }
}
export const unitFmt = (v) =>
  typeof v === "number"
    ? v.toLocaleString(undefined, { maximumFractionDigits: 5 })
    : String(v);
