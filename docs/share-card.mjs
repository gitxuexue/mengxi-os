// Client-only share art. Nothing is uploaded; all text and images are local.
import { VISUAL_PALETTE as P, drawPorcelainQR } from "./visual-palette.mjs";
export const CARD_SIZE = Object.freeze({ width: 1080, height: 1440 });
const SITE = "https://gitxuexue.github.io/mengxi-os/";
const C = Object.freeze({
  ...P,
  paper: P.white,
});
const serif = '"Songti SC","Noto Serif CJK SC","STSong",Georgia,serif';
const sans = 'system-ui,"Microsoft YaHei","PingFang SC",sans-serif';
const at = (path) => new URL(path, document.baseURI).href;
const image = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = at(src);
  });
export function wrapText(text, maxWidth, measure, maxLines = 4) {
  const source = Array.from(
    String(text ?? "")
      .trim()
      .replace(/\s+/gu, " "),
  )
    .slice(0, 600)
    .join("");
  const tokens =
    source.match(
      /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[^\s\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+|\s/gu,
    ) || [];
  const lines = [];
  let line = "";
  for (const token of tokens) {
    if (line && measure(line + token) > maxWidth) {
      lines.push(line.trim());
      line = token.trimStart();
    } else line += token;
    if (measure(line) > maxWidth) {
      // unbroken long identifiers
      const units = Array.from(line);
      line = "";
      for (const unit of units) {
        if (line && measure(line + unit) > maxWidth) {
          lines.push(line.trim());
          line = unit;
        } else line += unit;
      }
    }
  }
  if (line.trim()) lines.push(line.trim());
  if (lines.length > maxLines) {
    const shown = lines.slice(0, maxLines);
    let last = shown.at(-1);
    while (last && measure(last + "…") > maxWidth)
      last = Array.from(last).slice(0, -1).join("");
    shown[shown.length - 1] = last + "…";
    return shown;
  }
  return lines;
}
const rect = (ctx, x, y, w, h, color) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
};
function textBlock(ctx, value, x, y, maxWidth, step, maxLines = 4) {
  const lines = wrapText(
    value,
    maxWidth,
    (text) => ctx.measureText(text).width,
    maxLines,
  );
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * step));
  return y + lines.length * step;
}
function cover(ctx, img, x, y, w, h) {
  const factor = Math.max(w / img.width, h / img.height);
  const sw = w / factor,
    sh = h / factor;
  ctx.drawImage(
    img,
    (img.width - sw) / 2,
    (img.height - sh) / 2,
    sw,
    sh,
    x,
    y,
    w,
    h,
  );
}
export async function createSongCard({
  language = "zh",
  title,
  subtitle,
  stats = [],
  quote = "",
  kind = "learning",
} = {}) {
  const en = language === "en";
  if (document.fonts?.ready) await document.fonts.ready;
  const canvas = document.createElement("canvas");
  Object.assign(canvas, CARD_SIZE);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");
  const { width: w, height: h } = CARD_SIZE;
  rect(ctx, 0, 0, w, h, C.paper);
  const [art, qr, brand] = await Promise.all([
    image("./assets/song-world.webp").catch(() => null),
    image("./assets/dreampool-qr.png").catch(() => null),
    image("./assets/illustrations/brand.webp").catch(() => null),
  ]);
  // Keep the illustration untouched below a clear porcelain masthead. The
  // English and Chinese branding no longer sits over unpredictable artwork.
  rect(ctx, 0, 0, w, 16, C.red);
  if (art) cover(ctx, art, 46, 168, 988, 292);
  else rect(ctx, 46, 168, 988, 292, P.blueSoft);
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 2;
  ctx.strokeRect(34, 34, w - 68, h - 68);
  if (brand) {
    rect(ctx, 55, 46, 96, 96, C.white);
    ctx.drawImage(brand, 55, 46, 96, 96);
  }
  rect(ctx, 1000, 54, 6, 88, C.lapis);
  ctx.textAlign = "left";
  ctx.fillStyle = C.ink;
  ctx.font = "700 39px " + serif;
  ctx.fillText(en ? "DreamPool OS" : "梦溪万象", 165, 108);
  ctx.font = "600 23px " + sans;
  ctx.fillText(
    en ? "SONG DYNASTY · THE LIVING SCROLL" : "大宋文明全景 · 一卷万象",
    165,
    143,
  );
  ctx.fillStyle = C.red;
  ctx.font = "bold 27px " + sans;
  ctx.fillText(
    kind === "learning"
      ? en
        ? "SCHOLAR'S JOURNEY"
        : "知行长卷"
      : en
        ? "MUSEUM OF SONG"
        : "宋韵鉴赏",
    76,
    497,
  );
  ctx.fillStyle = C.ink;
  ctx.font = "bold 63px " + serif;
  let y = textBlock(
    ctx,
    title || (en ? "A Song journey" : "一卷大宋"),
    76,
    573,
    922,
    73,
    2,
  );
  ctx.fillStyle = C.lapis;
  ctx.font = "34px " + serif;
  y = textBlock(
    ctx,
    subtitle || (en ? "Explore the world of Shen Kuo" : "走进沈括的知识世界"),
    76,
    y + 15,
    920,
    43,
    2,
  );
  ctx.strokeStyle = C.line;
  ctx.beginPath();
  ctx.moveTo(76, y + 18);
  ctx.lineTo(w - 76, y + 18);
  ctx.stroke();
  let rowY = y + 58;
  const safeStats = Array.isArray(stats) ? stats.slice(0, 4) : [];
  safeStats.forEach(({ label, value }, i) => {
    const x = i % 2 === 0 ? 76 : 568,
      yy = rowY + Math.floor(i / 2) * 106;
    ctx.font = "23px " + sans;
    ctx.fillStyle = C.lapis;
    textBlock(ctx, label, x, yy, 430, 27, 1);
    ctx.font = "bold 39px " + serif;
    ctx.fillStyle = C.ink;
    textBlock(ctx, value, x, yy + 48, 430, 40, 1);
  });
  const quoteY = rowY + Math.ceil(safeStats.length / 2) * 106 + 8;
  if (quote && quoteY < 1110) {
    rect(ctx, 76, quoteY - 13, 4, 90, C.red);
    ctx.fillStyle = C.ink;
    ctx.font = "29px " + serif;
    textBlock(
      ctx,
      quote,
      98,
      quoteY + 17,
      900,
      38,
      Math.min(3, Math.max(1, Math.floor((1170 - quoteY) / 38))),
    );
  }
  rect(ctx, 66, 1200, w - 132, 168, P.blueSoft);
  rect(ctx, 66, 1200, 6, 168, P.lapis);
  ctx.fillStyle = C.red;
  ctx.font = "bold 29px " + sans;
  ctx.fillText(en ? "Enter Song China" : "扫码入梦溪", 92, 1251);
  ctx.fillStyle = C.ink;
  ctx.font = "22px " + sans;
  ctx.fillText(SITE, 92, 1290);
  ctx.fillStyle = C.lapis;
  ctx.font = "20px " + sans;
  ctx.fillText(
    en
      ? "619 essays · 28 workshops · zero install"
      : "619 则笔谈 · 28 工坊 · 无需安装",
    92,
    1330,
  );
  if (qr) drawPorcelainQR(ctx, qr, 830, 1211, 144);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("Image export failed")),
      "image/png",
    ),
  );
}
export async function exportSongCard(options = {}) {
  const blob = await createSongCard(options);
  const url = URL.createObjectURL(blob),
    anchor = document.createElement("a");
  anchor.href = url;
  anchor.download =
    options.kind === "museum"
      ? "dream-pool-museum.png"
      : "dream-pool-journey.png";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return blob;
}
