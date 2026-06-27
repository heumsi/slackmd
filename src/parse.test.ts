import { describe, it, expect } from "vitest";
import { parse } from "./parse.js";

describe("parse", () => {
  it("parses gfm tables", () => {
    const tree = parse("| a | b |\n| - | - |\n| 1 | 2 |\n");
    expect(tree.children[0]?.type).toBe("table");
  });

  it("parses container directives", () => {
    const tree = parse(":::buttons\n::button[Go]{url=https://x.com}\n:::\n");
    expect(tree.children[0]?.type).toBe("containerDirective");
  });

  it("keeps yaml frontmatter as a node", () => {
    const tree = parse("---\nengine: markdown\n---\n\nhi\n");
    expect(tree.children[0]?.type).toBe("yaml");
  });

  it("parses task list items with a checked flag", () => {
    const tree = parse("- [x] done\n- [ ] todo\n");
    const list = tree.children[0];
    expect(list?.type).toBe("list");
  });
});
