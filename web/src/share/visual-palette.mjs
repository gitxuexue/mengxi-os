// Semantic paints for diagrams and local PNG exports. UI colors mirror the
// declared porcelain/ink/cinnabar/lapis CSS tokens. Materials have their own
// natural shades, never a blanket hue restriction.
export const VISUAL_PALETTE = Object.freeze({
  white: "#ffffff",
  paper: "#f7f5f0",
  ink: "#111214",
  body: "#232529",
  muted: "#5c6066",
  red: "#c8281e",
  redSoft: "#fdf2f1",
  lapis: "#184e77",
  blue: "#315f8a",
  blueSoft: "#edf4fa",
  water: "#a8c9e2",
  celadon: "#305f52",
  celadonSoft: "#e8f3ee",
  celadonMid: "#afcfc4",
  celadonDeep: "#82a99b",
  plum: "#684a67",
  plumSoft: "#f3ecf3",
  plumMid: "#d3bfd3",
  gold: "#91610e",
  goldSoft: "#fbf6ea",
  brass: "#d5b477",
  brassLight: "#f1dfb7",
  line: "#e6e3dc",
  outline: "#7b8791",
  night: "#283a54",
  moonlight: "#f4e5af",
  porcelainBlue: "#d6e7f0",
  mineralBlue: "#94b7cf",
  clay: "#dcc6ae",
  clayLight: "#f2e6d9",
  wood: "#e8cf9d",
  woodLine: "#7c5e32",
  stone: "#ded9ce",
});

// Keep each local QR's exact light/dark pixel pattern. Draw crisp modules in
// lapis on pure white instead of inheriting an obsolete image tint.
export function drawPorcelainQR(ctx, qr, x, y, size) {
  const stamp = document.createElement("canvas");
  stamp.width = qr.width;
  stamp.height = qr.height;
  const sc = stamp.getContext("2d");
  if (!sc) return;
  sc.drawImage(qr, 0, 0);
  const pixels = sc.getImageData(0, 0, stamp.width, stamp.height);
  const rgb = VISUAL_PALETTE.lapis.slice(1).match(/../g).map((v) => parseInt(v, 16));
  for (let i = 0; i < pixels.data.length; i += 4) {
    const dark = pixels.data[i + 3] > 0 &&
      (pixels.data[i] + pixels.data[i + 1] + pixels.data[i + 2]) / 3 < 128;
    pixels.data.set(dark ? [...rgb, 255] : [255, 255, 255, 255], i);
  }
  sc.putImageData(pixels, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(stamp, x, y, size, size);
  ctx.restore();
}
