import { describe, it, expect } from "vitest";
import type { List } from "mdast";
import { parse } from "../parse.js";
import { listToBlock } from "./list.js";
import { DEFAULT_OPTIONS } from "../types.js";

function listOf(md: string): List {
  const node = parse(md).children[0];
  if (node?.type !== "list") throw new Error("expected list");
  return node;
}

describe("listToBlock", () => {
  it("serialises nesting as separate list elements with indent levels", () => {
    const block = listToBlock(listOf("- a\n- b\n  - b1\n- c\n"), DEFAULT_OPTIONS, []);
    const indents = block.elements.map((e) => (e.type === "rich_text_list" ? e.indent : -1));
    expect(indents).toEqual([0, 1, 0]);
    expect(block.elements[0]).toMatchObject({ style: "bullet", indent: 0 });
    expect(block.elements[1]).toMatchObject({ style: "bullet", indent: 1 });
  });

  it("maps ordered lists with offset for non-1 starts", () => {
    const block = listToBlock(listOf("3. third\n4. fourth\n"), DEFAULT_OPTIONS, []);
    expect(block.elements[0]).toMatchObject({ style: "ordered", indent: 0, offset: 2 });
  });

  it("prefixes task items with unicode boxes by default", () => {
    const block = listToBlock(listOf("- [x] done\n- [ ] todo\n"), DEFAULT_OPTIONS, []);
    const first = block.elements[0];
    if (first?.type !== "rich_text_list") throw new Error("expected list");
    expect(first.elements[0]?.elements[0]).toEqual({ type: "text", text: "☑ done" });
    expect(first.elements[1]?.elements[0]).toEqual({ type: "text", text: "☐ todo" });
  });

  it("uses emoji checkboxes when taskList is emoji", () => {
    const block = listToBlock(listOf("- [x] done\n"), { ...DEFAULT_OPTIONS, taskList: "emoji" }, []);
    const first = block.elements[0];
    if (first?.type !== "rich_text_list") throw new Error("expected list");
    expect(first.elements[0]?.elements[0]).toEqual({ type: "emoji", name: "white_check_mark" });
  });
});
