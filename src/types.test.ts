import { describe, it, expect } from "vitest";
import type { Block, HeaderBlock, RichTextBlock, Warning, SlackmdResult } from "./types.js";
import { DEFAULT_OPTIONS } from "./types.js";

describe("types", () => {
  it("exposes resolved default options", () => {
    expect(DEFAULT_OPTIONS).toEqual({ engine: "rich_text", headerLevel: 2, taskList: "unicode" });
  });

  it("composes a typed block array", () => {
    const header: HeaderBlock = { type: "header", text: { type: "plain_text", text: "hi", emoji: true } };
    const rt: RichTextBlock = { type: "rich_text", elements: [] };
    const blocks: Block[] = [header, rt];
    const result: SlackmdResult = { blocks, warnings: [] as Warning[] };
    expect(result.blocks).toHaveLength(2);
  });
});
