import { describe, it, expect } from "vitest";
import type { Heading } from "mdast";
import { parse } from "../parse.js";
import { headingToBlocks } from "./heading.js";
import { DEFAULT_OPTIONS, type Warning } from "../types.js";

function headingOf(md: string): Heading {
  const node = parse(md).children[0];
  if (node?.type !== "heading") throw new Error("expected heading");
  return node;
}

describe("headingToBlocks", () => {
  it("maps H1 to a header block", () => {
    const blocks = headingToBlocks(headingOf("# Title"), DEFAULT_OPTIONS, []);
    expect(blocks).toEqual([{ type: "header", text: { type: "plain_text", text: "Title", emoji: true } }]);
  });

  it("maps H3 to a bold rich_text section", () => {
    const blocks = headingToBlocks(headingOf("### Sub"), DEFAULT_OPTIONS, []);
    expect(blocks).toEqual([
      { type: "rich_text", elements: [{ type: "rich_text_section", elements: [{ type: "text", text: "Sub", style: { bold: true } }] }] },
    ]);
  });

  it("falls back to bold when an H1 contains a link", () => {
    const warnings: Warning[] = [];
    const blocks = headingToBlocks(headingOf("# [x](https://x.com)"), DEFAULT_OPTIONS, warnings);
    expect(blocks[0]?.type).toBe("rich_text");
    expect(warnings.some((w) => w.code === "HEADER_FALLBACK_BOLD")).toBe(true);
  });

  it("falls back to bold when an H1 exceeds 150 chars", () => {
    const warnings: Warning[] = [];
    const long = "# " + "a".repeat(151);
    const blocks = headingToBlocks(headingOf(long), DEFAULT_OPTIONS, warnings);
    expect(blocks[0]?.type).toBe("rich_text");
    expect(warnings.some((w) => w.code === "HEADER_TRUNCATED")).toBe(true);
  });

  it("skips an empty heading", () => {
    expect(headingToBlocks(headingOf("#  "), DEFAULT_OPTIONS, [])).toEqual([]);
  });
});
