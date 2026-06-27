import { describe, it, expect } from "vitest";
import { parse } from "../parse.js";
import { richTextEngine } from "./richText.js";
import { DEFAULT_OPTIONS } from "../types.js";

describe("richTextEngine", () => {
  it("dispatches each top-level node to the right block", () => {
    const md = "# Title\n\npara\n\n- a\n\n> q\n\n---\n";
    const blocks = richTextEngine(parse(md), DEFAULT_OPTIONS, []);
    expect(blocks.map((b) => b.type)).toEqual(["header", "rich_text", "rich_text", "rich_text", "divider"]);
  });

  it("skips the frontmatter yaml node", () => {
    const blocks = richTextEngine(parse("---\nengine: rich_text\n---\n\nhi\n"), DEFAULT_OPTIONS, []);
    expect(blocks.map((b) => b.type)).toEqual(["rich_text"]);
  });
});
