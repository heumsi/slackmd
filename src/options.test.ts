import { describe, it, expect } from "vitest";
import { parse } from "./parse.js";
import { resolveOptions } from "./options.js";

describe("resolveOptions", () => {
  it("uses defaults when nothing is set", () => {
    const { options } = resolveOptions(parse("hi"), {});
    expect(options).toEqual({ engine: "rich_text", headerLevel: 2, taskList: "unicode" });
  });

  it("frontmatter overrides defaults", () => {
    const { options } = resolveOptions(parse("---\nengine: markdown\nheaderLevel: 1\n---\nhi"), {});
    expect(options.engine).toBe("markdown");
    expect(options.headerLevel).toBe(1);
  });

  it("caller option overrides frontmatter", () => {
    const { options } = resolveOptions(parse("---\nengine: markdown\n---\nhi"), { engine: "rich_text" });
    expect(options.engine).toBe("rich_text");
  });

  it("warns on unknown frontmatter keys", () => {
    const { warnings } = resolveOptions(parse("---\nnope: 1\n---\nhi"), {});
    expect(warnings.some((w) => w.code === "UNKNOWN_FRONTMATTER_KEY")).toBe(true);
  });

  it("warns on invalid frontmatter value", () => {
    const { warnings } = resolveOptions(parse("---\nengine: 123\n---\nhi"), {});
    expect(warnings.some((w) => w.code === "INVALID_FRONTMATTER_VALUE")).toBe(true);
  });

  it("warns on unparseable frontmatter", () => {
    const { warnings } = resolveOptions(parse("---\n[unclosed\n---\nhi"), {});
    expect(warnings.some((w) => w.code === "FRONTMATTER_PARSE_ERROR")).toBe(true);
  });

  it("ignores undefined caller fields so frontmatter still wins", () => {
    const { options } = resolveOptions(parse("---\nengine: markdown\n---\nhi"), { engine: undefined });
    expect(options.engine).toBe("markdown");
  });
});
