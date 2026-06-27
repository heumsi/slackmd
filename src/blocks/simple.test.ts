import { describe, it, expect } from "vitest";
import type { Blockquote, Code, Image, Paragraph } from "mdast";
import { parse } from "../parse.js";
import { blockquoteToBlock, codeToBlock, thematicBreakToBlock, imageToBlock, paragraphToBlocks } from "./simple.js";
import { DEFAULT_OPTIONS } from "../types.js";

const first = (md: string) => parse(md).children[0]!;

describe("simple block handlers", () => {
  it("maps blockquote to rich_text_quote", () => {
    const block = blockquoteToBlock(first("> hi") as Blockquote, DEFAULT_OPTIONS, []);
    expect(block.elements[0]).toEqual({ type: "rich_text_quote", elements: [{ type: "text", text: "hi" }] });
  });

  it("maps fenced code to rich_text_preformatted", () => {
    const block = codeToBlock(first("```\nx = 1\n```") as Code);
    expect(block.elements[0]).toEqual({ type: "rich_text_preformatted", elements: [{ type: "text", text: "x = 1" }] });
  });

  it("maps thematic break to divider", () => {
    expect(thematicBreakToBlock()).toEqual({ type: "divider" });
  });

  it("maps image to an image block", () => {
    const para = first("![cat](https://x.com/c.png)") as Paragraph;
    const img = para.children[0] as Image;
    expect(imageToBlock(img)).toEqual({ type: "image", image_url: "https://x.com/c.png", alt_text: "cat" });
  });

  it("splits a paragraph with an inline image into text + image blocks", () => {
    const para = first("before ![cat](https://x.com/c.png) after") as Paragraph;
    const blocks = paragraphToBlocks(para, DEFAULT_OPTIONS, []);
    expect(blocks.map((b) => b.type)).toEqual(["rich_text", "image", "rich_text"]);
  });
});
