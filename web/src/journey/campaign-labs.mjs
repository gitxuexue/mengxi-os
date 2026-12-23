// Hand-authored workshop objectives for all 28 safe teaching kernels.
// Values are fictional teaching orders, never claimed ancient measurements.
import { computeLab } from "../labs/lab-engine.js";
const range = (v, a, b) => v >= a - 1e-8 && v <= b + 1e-8;
export const GOALS = {
  printing: {
    title: ["书商的急单", "The bookseller’s deadline"],
    brief: [
      "接到一笔至少200份的订单。保证排版至少20分钟、每份印刷至少0.2分钟，同时让总时间不超过95分钟。",
      "Print at least 200 copies. Allow at least 20 minutes for setup and 0.2 minutes per copy, and keep the total within 95 minutes.",
    ],
    hint: [
      "排版一次，多次复用；保持印刷条件后，逐步改变印数。",
      "Reuse typesetting. Adjust copies and per-copy time to meet the order.",
    ],
    test: (p, r) =>
      p.copies >= 200 && p.setup >= 20 && p.print >= 0.2 && r.total <= 95,
    solution: { copies: 200, setup: 25, print: 0.3 },
  },
  declination: {
    title: ["校准航表", "Calibrate a navigation table"],
    brief: [
      "将真航向固定为90°，调整磁偏角，使磁航向为75°。",
      "Keep true heading at 90° and adjust declination to obtain a 75° magnetic heading.",
    ],
    hint: [
      "东偏为正；用真航向减去磁偏角。",
      "East declination is positive; subtract it from the true heading.",
    ],
    test: (p, r) => p.heading === 90 && range(r.magnetic, 74.9, 75.1),
    solution: { heading: 90, delta: 15 },
  },
  pinhole: {
    title: ["为画师成倒影", "An inverted image for the painter"],
    brief: [
      "物高保持8厘米，物距50厘米，将倒像高度调在5.5–6.5厘米。",
      "Keep the object 8 cm high at 50 cm distance. Produce an inverted image 5.5–6.5 cm tall.",
    ],
    hint: [
      "控制像距；负号表示倒立。",
      "Adjust image distance; a negative sign indicates inversion.",
    ],
    test: (p, r) => p.height === 8 && p.u === 50 && range(r.image, -6.5, -5.5),
    solution: { height: 8, u: 50, v: 40 },
  },
  moon: {
    title: ["寻找上弦月", "Find the first quarter moon"],
    brief: [
      "观测周期前半段，找到亮面比例48%–52%的月亮。",
      "In the first half of the cycle, find a moon with 48%–52% illuminated.",
    ],
    hint: [
      "朔望周期约29.53日；从新月后约四分之一周期寻找。",
      "The lunar cycle is about 29.53 days. Look near one-quarter of the cycle after new moon.",
    ],
    test: (p, r) => p.day < 14.8 && range(r.lit, 48, 52),
    solution: { day: 7.4 },
  },
  layers: {
    title: ["筹划百工堆料", "Stack the workshop inventory"],
    brief: [
      "调节平方层数，使总件数在500到600之间。",
      "Adjust the number of square layers to hold between 500 and 600 objects.",
    ],
    hint: [
      "每一层都按边长平方增加。",
      "Each layer contains the square of its side length.",
    ],
    test: (p, r) => range(r.count, 500, 600),
    solution: { n: 11 },
  },
  segment: {
    title: ["丈量圆弧园地", "Measure a garden segment"],
    brief: [
      "半径至少10厘米，调节圆心角，使弓形面积落在40–60平方厘米。",
      "Use a radius of at least 10 cm and adjust the central angle until the segment covers 40–60 cm².",
    ],
    hint: [
      "增大角度，弓形面积也增大。",
      "Increase the angle to enlarge the segment.",
    ],
    test: (p, r) => p.radius >= 10 && range(r.area, 40, 60),
    solution: { radius: 10, theta: 115 },
  },
  density: {
    title: ["鉴别浮沉样品", "Compare sample density"],
    brief: [
      "调配教学样品，使质量/体积在1.05–1.15克/毫升。",
      "Adjust a teaching sample to density 1.05–1.15 g/mL.",
    ],
    hint: ["密度等于质量除以体积。", "Density equals mass divided by volume."],
    test: (p, r) => range(r.density, 1.05, 1.15),
    solution: { mass: 110, volume: 100 },
  },
  erosion: {
    title: ["山河刻度", "A landscape timescale"],
    brief: [
      "用简化模型模拟累计侵蚀深度1–1.2米。",
      "Use the simplified model to reach cumulative erosion of 1–1.2 metres.",
    ],
    hint: [
      "侵蚀率以毫米每年计，千毫米为一米。",
      "Rates are in mm/year; 1,000 mm equals one metre.",
    ],
    test: (p, r) => range(r.depth, 1, 1.2),
    solution: { rate: 0.2, years: 5000 },
  },
  waterlock: {
    title: ["水闸平衡案", "Balance the water basins"],
    brief: [
      "将两盆理想水体的平衡水位调到2.9–3.1米，并交换至少30立方米水。",
      "Bring two ideal water basins to an equilibrium level of 2.9–3.1 m with at least 30 m³ exchanged.",
    ],
    hint: [
      "面积与初始水位共同决定最终水位；固定其余参数改变一侧水位。",
      "Areas and initial levels determine equilibrium. Change one initial level while holding the others constant.",
    ],
    test: (p, r) => range(r.level, 2.9, 3.1) && r.exchange >= 30,
    solution: { a: 40, b: 60, h1: 6, h2: 1 },
  },
  stability: {
    title: ["陈列台的稳固性", "Stabilise a display pedestal"],
    brief: [
      "理想教学底座高度至少6米，让临界角达到35°以上。",
      "For an ideal educational pedestal at least 6 m tall, achieve a critical angle of at least 35°.",
    ],
    hint: [
      "在模型中，增大底宽可提升临界角。",
      "Increasing base width increases the critical angle in this model.",
    ],
    test: (p, r) => p.height >= 6 && r.angle >= 35,
    solution: { height: 6, width: 9 },
  },
  string: {
    title: ["调律一弦", "Tune one string"],
    brief: [
      "调整模型弦长、张力或线密度，将基频调至105–115赫兹。",
      "Adjust model string length, tension or linear density to obtain a fundamental frequency of 105–115 Hz.",
    ],
    hint: [
      "缩短弦长或提高张力可提高频率。",
      "Shorter strings or higher tension raise frequency.",
    ],
    test: (p, r) => range(r.frequency, 105, 115),
    solution: { length: 0.5, tension: 60, density: 0.005 },
  },
  inverseSquare: {
    title: ["灯下辨字", "Light the reading desk"],
    brief: [
      "调节理想光源强度与距离，使照度达到40–45勒克斯。",
      "Adjust ideal light intensity and distance to reach 40–45 lux.",
    ],
    hint: [
      "照度随距离平方减小，距离较短时变化更明显。",
      "Illuminance falls with the square of distance.",
    ],
    test: (p, r) => range(r.lux, 40, 45),
    solution: { intensity: 27, distance: 0.8 },
  },
  solar: {
    title: ["夏日太阳表", "The summer solar table"],
    brief: [
      "调整黄经及倾角，把太阳赤纬调到20–23°正值。",
      "Adjust longitude and tilt to obtain positive solar declination between 20° and 23°.",
    ],
    hint: [
      "正赤纬位于模型周期0°至180°内。",
      "Positive declination occurs between 0° and 180° in the model.",
    ],
    test: (p, r) => range(r.decl, 20, 23),
    solution: { longitude: 120, tilt: 23.44 },
  },
  polar: {
    title: ["绘制天极星位", "Plot a star near the pole"],
    brief: [
      "将星位调到x接近0（绝对值小于0.1），y位于2°到4°的范围。",
      "Plot the star near x=0 (within 0.1) and y between 2° and 4°.",
    ],
    hint: ["相位90°使余弦接近零。", "At 90°, cosine is approximately zero."],
    test: (p, r) => Math.abs(r.x) < 0.1 && range(r.y, 2, 4),
    solution: { radius: 3, phase: 90 },
  },
  tides: {
    title: ["潮汐观测站", "A tide observation"],
    brief: [
      "将理想潮汐模型的水位调至1.4–1.6米（波幅不低于1.5米）。",
      "Bring the ideal tide model to 1.4–1.6 m, with amplitude at least 1.5 m.",
    ],
    hint: [
      "余弦模型在时刻零达到最大值。",
      "The cosine model peaks at time zero.",
    ],
    test: (p, r) => p.amp >= 1.5 && range(r.height, 1.4, 1.6),
    solution: { amp: 1.5, hour: 0 },
  },
  rainbow: {
    title: ["透过水滴看光", "Light through a droplet"],
    brief: [
      "折射率保持至少1.3，令折射角落在28–30°。",
      "Keep the refractive index at least 1.3 and obtain a refraction angle of 28°–30°.",
    ],
    hint: [
      "减小入射角通常会减小折射角。",
      "Reducing the incident angle generally reduces the refracted angle.",
    ],
    test: (p, r) => p.index >= 1.3 && range(r.angleOut, 28, 30),
    solution: { angle: 40, index: 1.33 },
  },
  baseline: {
    title: ["核算账册增幅", "Audit the ledger growth"],
    brief: [
      "以不低于100的基数，模拟约150%增长（145–155%）。",
      "Use a baseline of at least 100 and model growth of about 150% (145–155%).",
    ],
    hint: [
      "150%增长是基数的2.5倍。",
      "A 150% increase results in 2.5 times the baseline.",
    ],
    test: (p, r) => p.before >= 100 && range(r.growth, 145, 155),
    solution: { before: 100, after: 250 },
  },
  perspective: {
    title: ["画师的取景框", "The painter’s viewing frame"],
    brief: [
      "保持物距至少10单位，使投影高度达到2–2.2厘米。",
      "Keep object distance at least 10 units and obtain a projected height between 2 and 2.2 cm.",
    ],
    hint: [
      "焦距增加可放大投影，距离增加会缩小。",
      "A greater focal length enlarges the projection; greater distance shrinks it.",
    ],
    test: (p, r) => p.distance >= 10 && range(r.projected, 2, 2.2),
    solution: { height: 6, distance: 15, focal: 5 },
  },
  tuning: {
    title: ["寻找纯五度", "Find a perfect fifth"],
    brief: [
      "设置三分损益式教学模型，求得1.49–1.51的归一化频率比。",
      "Set the simplified tuning model to a normalized ratio of 1.49–1.51.",
    ],
    hint: [
      "五度的理想频率关系为3:2。",
      "The ideal frequency ratio of a fifth is 3:2.",
    ],
    test: (p, r) => range(r.ratio, 1.49, 1.51),
    solution: { base: 220, steps: 1 },
  },
  beats: {
    title: ["校准三次拍频", "Three beats per second"],
    brief: [
      "调两种合成音频，使拍频为3赫兹。",
      "Adjust two synthetic tones to produce a beat frequency of 3 Hz.",
    ],
    hint: [
      "拍频是两个频率差值的绝对值。",
      "Beat frequency is the absolute difference between the tones.",
    ],
    test: (p, r) => r.beat === 3,
    solution: { a: 220, b: 223 },
  },
  gnomon: {
    title: ["日影标定", "Calibrate the sundial shadow"],
    brief: [
      "竿高保持1米，调整太阳高度角，使理想影长1.5–1.6米。",
      "Keep gnomon height at 1 m and adjust solar altitude to obtain an ideal shadow distance of 1.5–1.6 m.",
    ],
    hint: ["太阳越低，影子越长。", "A lower sun casts a longer shadow."],
    test: (p, r) => p.height === 1 && range(r.shadow, 1.5, 1.6),
    solution: { height: 1, alt: 33 },
  },
  frustum: {
    title: ["器皿的理想容积", "An ideal vessel capacity"],
    brief: [
      "调节理想截圆锥形器皿，让其体积达到300–350立方厘米。",
      "Adjust an ideal frustum-shaped vessel to a volume of 300–350 cm³.",
    ],
    hint: [
      "固定两端半径后，体积与高度成比例。",
      "With both radii fixed, volume is proportional to height.",
    ],
    test: (p, r) => range(r.volume, 300, 350),
    solution: { a: 8, b: 3, h: 3 },
  },
  lever: {
    title: ["天平学徒", "The balance apprentice"],
    brief: [
      "在理想无摩擦杠杆教学模型中，使平衡所需质量为1.5–1.6千克。",
      "In an ideal frictionless balance model, require a balancing mass of 1.5–1.6 kg.",
    ],
    hint: [
      "左右力矩相等；增大左臂长度意味着平衡质量增加。",
      "Equal torques balance; a longer left arm requires more balancing mass.",
    ],
    test: (p, r) => range(r.mass2, 1.5, 1.6),
    solution: { mass: 2, left: 0.8, right: 1 },
  },
  flow: {
    title: ["河渠水流算例", "An irrigation flow exercise"],
    brief: [
      "在理想均匀流模型中，保持宽度至少3米，使流量达到5–5.5立方米每秒。",
      "In an ideal uniform-flow model, keep width at least 3 m and obtain a flow of 5–5.5 m³/s.",
    ],
    hint: [
      "流量是宽度、深度和流速的乘积。",
      "Flow equals width × depth × velocity.",
    ],
    test: (p, r) => p.width >= 3 && range(r.flow, 5, 5.5),
    solution: { width: 5, depth: 1.2, velocity: 0.9 },
  },
  weiqi: {
    title: ["围棋天文数字", "The astronomical number of Go"],
    brief: [
      "改变棋盘边长，让三态盘面数恰有173位十进制数。",
      "Find a square board whose three-state configuration count has exactly 173 decimal digits.",
    ],
    hint: [
      "每格有三种状态，先把边长平方，再求三的幂；通常的19路棋盘是线索。",
      "Each intersection has three states, so square the side length and raise three to that power; the regular 19-line board is a clue.",
    ],
    test: (p, r) => r.digits === 173,
    solution: { size: 19 },
  },
  junliang: {
    title: ["书院郊游茶点簿", "The academy picnic register"],
    brief: [
      "固定12位来客、每客2份茶点，备料恰好用尽且无缺。",
      "Plan refreshments for 12 academy guests at two servings each; prepare exactly enough, with no shortage or surplus.",
    ],
    hint: [
      "来客人数乘每客份数即所需；只核算本次民间聚会。",
      "Multiply guests by servings; this is a civilian event ledger only.",
    ],
    test: (p, r) => p.guests === 12 && p.servings === 2 && r.balance === 0,
    solution: { guests: 12, servings: 2, stock: 24 },
  },
  twelve_qi_cal: {
    title: ["寻访均值历的夏至", "Find midsummer in the mean calendar"],
    brief: [
      "在2026年内，找到模型均匀黄经88°–92°的一日（教学近似，不是精确节气）。",
      "Find a date in 2026 with mean longitude 88°–92° in the teaching model, not the actual calculated solar term.",
    ],
    hint: [
      "以立春315°为起点沿均匀太阳年推进，90°接近六月。",
      "Move forward from the 315° spring anchor; 90° falls near June.",
    ],
    test: (p, r) => p.year === 2026 && range(r.solarLongitude, 88, 92),
    solution: { year: 2026, month: 6, day: 21 },
  },
  water_clock: {
    title: ["六响水钟", "Six ticks of the water clock"],
    brief: [
      "把理想水钟的周期调到10秒，在60秒时恰好完成6个节拍。",
      "Tune the ideal water clock to a ten-second period with exactly six ticks in sixty seconds.",
    ],
    hint: [
      "周期=定容水斗容量÷注水率；时刻用完整周期计数。",
      "Period equals bucket volume divided by filling rate; count whole cycles.",
    ],
    test: (p, r) =>
      p.elapsed === 60 && range(r.period, 9.999999, 10.000001) && r.ticks === 6,
    solution: { volume: 100, rate: 10, elapsed: 60 },
  },
};

export const defaults = (lab) =>
  Object.fromEntries(lab.params.map((p) => [p.key, p.default]));
export function labGoal(lab, params) {
  const g = GOALS[lab.id];
  if (!g) throw Error("Unknown workshop");
  const p = { ...defaults(lab), ...params };
  const output = computeLab(lab, p);
  return { pass: g.test(p, output), params: p, output };
}
