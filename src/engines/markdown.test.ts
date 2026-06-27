import { describe, it, expect } from "vitest";
import { parse } from "../parse.js";
import { markdownEngine } from "./markdown.js";
import { DEFAULT_OPTIONS } from "../types.js";

describe("markdownEngine", () => {
  it("passes prose through a markdown block", () => {
    const blocks = markdownEngine(parse("# Hi\n\n**bold** and a list:\n\n- a\n- b\n"), DEFAULT_OPTIONS, []);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]?.type).toBe("markdown");
    expect((blocks[0] as { text: string }).text).toContain("# Hi");
    expect((blocks[0] as { text: string }).text).toContain("- a");
  });

  it("intercepts a lone image paragraph into an image block", () => {
    const blocks = markdownEngine(parse("text\n\n![cat](https://x.com/c.png)\n\nmore\n"), DEFAULT_OPTIONS, []);
    expect(blocks.map((b) => b.type)).toEqual(["markdown", "image", "markdown"]);
  });

  it("intercepts directives", () => {
    const blocks = markdownEngine(parse("hi\n\n:::buttons\n::button[Go]{url=https://x.com}\n:::\n"), DEFAULT_OPTIONS, []);
    expect(blocks.map((b) => b.type)).toEqual(["markdown", "actions"]);
  });
});
