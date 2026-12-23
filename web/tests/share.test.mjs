import { describe, it, expect } from "vitest";
import { wrapText, CARD_SIZE } from "../src/share/share-card.mjs";
describe("share-card layout", () => {
  it("wraps ordinary words without dropping content", () =>
    expect(wrapText("Song China alive again", 10, (s) => s.length, 8)).toEqual([
      "Song China",
      "alive",
      "again",
    ]));
  it("wraps Chinese and indivisible tokens at boundaries", () => {
    const l = wrapText("梦溪万象宋朝ABCDEFGHIJKLMNOP", 7, (s) => s.length, 6);
    expect(l.every((x) => x.length <= 7)).toBe(true);
    expect(l.join("")).toBe("梦溪万象宋朝ABCDEFGHIJKLMNOP");
  });
  it("bounded text handles long content and respects card size", () => {
    const l = wrapText("a ".repeat(200), 10, (s) => s.length, 2);
    expect(l).toHaveLength(2);
    expect(l[1]).toMatch(/…$/);
    expect(CARD_SIZE).toEqual({ width: 1080, height: 1440 });
  });
});
