import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { VISUAL_PALETTE as P } from "../src/share/visual-palette.mjs";
import { computeLab, renderViz } from "../src/labs/lab-engine.js";

const tokens = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8");
const labs = JSON.parse(readFileSync(new URL("../../data/labs.json", import.meta.url), "utf8"));
const pairs = {
  white: "--bg-canvas", paper: "--bg-subtle", ink: "--ink-strong",
  body: "--ink-body", muted: "--ink-muted", red: "--accent-cinnabar",
  redSoft: "--accent-cinnabar-soft", lapis: "--accent-lapis",
  blueSoft: "--accent-lapis-soft", gold: "--accent-gold",
  goldSoft: "--accent-gold-soft", celadon: "--accent-celadon",
  celadonSoft: "--accent-celadon-soft", plum: "--accent-plum",
  plumSoft: "--accent-plum-soft", line: "--border-hairline",
  outline: "--border-control",
};
function luminance(hex) {
  const [r, g, b] = hex.slice(1).match(/../g).map((x) => parseInt(x, 16) / 255)
    .map((v) => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return .2126*r + .7152*g + .0722*b;
}
function contrast(a, b) {
  const [lo, hi] = [luminance(a), luminance(b)].sort((x,y)=>x-y);
  return (hi + .05)/(lo + .05);
}
describe("one visual language for graphics and UI", () => {
  test("shared diagram and export paints match all canonical CSS tokens", () => {
    for (const [paint, token] of Object.entries(pairs)) {
      const css = tokens.match(new RegExp(token + "\\s*:\\s*(#[0-9a-f]{6})", "i"))?.[1];
      expect(P[paint], token).toBe(css?.toLowerCase());
    }
    for (const bg of [P.white, P.paper, P.blueSoft, P.goldSoft, P.celadonSoft, P.plumSoft]) {
      expect(contrast(P.ink, bg)).toBeGreaterThan(7);
      expect(contrast(P.muted, bg)).toBeGreaterThan(4.5);
    }
    for (const [fg,bg] of [[P.red,P.redSoft],[P.lapis,P.blueSoft],[P.gold,P.goldSoft],[P.celadon,P.celadonSoft],[P.plum,P.plumSoft]]) {
      expect(contrast(fg,bg)).toBeGreaterThan(4.5);
    }
    expect(contrast(P.outline,P.white)).toBeGreaterThan(3);
  });
  test("every legacy SVG uses semantic drawing paints in both languages", () => {
    const paints = new Set([...Object.values(P), "none"]);
    for (const lab of labs) {
      const p = Object.fromEntries(lab.params.map(x=>[x.key,x.default]));
      for (const lang of ["zh","en"]) {
        const svg = renderViz(lab,p,computeLab(lab,p),lang);
        expect(svg.includes("NaN"), lab.id).toBe(false);
        for (const [,paint] of svg.matchAll(/(?:fill|stroke)="([^"]+)"/g))
          expect(paints.has(paint), lab.id+" "+paint).toBe(true);
        if (lab.visual === "compass" && lang === "en") {
          expect(svg).toContain("lapis: magnetic");
          expect(svg).not.toContain("green: magnetic");
        }
      }
    }
  });
});
