import { describe, it, expect } from "vitest";
import { slackmd } from "./index.js";

describe("slackmd", () => {
  it("defaults to the rich_text engine", () => {
    const { blocks } = slackmd("# Hi");
    expect(blocks[0]).toEqual({ type: "header", text: { type: "plain_text", text: "Hi", emoji: true } });
  });

  it("honours the markdown engine option", () => {
    const { blocks } = slackmd("# Hi\n\ntext", { engine: "markdown" });
    expect(blocks[0]?.type).toBe("markdown");
  });

  it("reads engine from frontmatter", () => {
    const { blocks } = slackmd("---\nengine: markdown\n---\n\ntext");
    expect(blocks[0]?.type).toBe("markdown");
  });

  it("returns warnings array", () => {
    const { warnings } = slackmd("# " + "a".repeat(200));
    expect(warnings.some((w) => w.code === "HEADER_TRUNCATED")).toBe(true);
  });
});
