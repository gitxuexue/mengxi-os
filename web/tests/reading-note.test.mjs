import { describe, it, expect } from "vitest";
import { readingNote } from "../src/journey/reading-note.js";
describe("optional present-day reading note", () => {
  it("does not create placeholder notes", () => {
    for (const value of [undefined, null, "", "  ", 1]) expect(readingNote({modernNote:value},"zh")).toBe("");
  });
  it("renders escaped text as a separate, closed native disclosure", () => {
    const value = readingNote({modernNote:"<img src=x> & text"},"en");
    expect(value).toContain('<details class="reading-note">');
    expect(value).not.toContain("<details open");
    expect(value).toContain("A note from today");
    expect(value).toContain("&lt;img src=x&gt; &amp; text");
    expect(readingNote({modernNote:"近世考证"},"zh")).toContain("今人旁注");
  });
});
