import { describe, it, expect } from "vitest";
import type { PhrasingContent } from "mdast";
import { parse } from "./parse.js";
import { phrasingToRich, collectPlainText } from "./inline.js";
import { DEFAULT_OPTIONS } from "./types.js";

function inlineOf(md: string): PhrasingContent[] {
  const para = parse(md).children[0];
  if (para?.type !== "paragraph") throw new Error("expected paragraph");
  return para.children;
}

describe("phrasingToRich", () => {
  it("maps bold, italic, code", () => {
    const els = phrasingToRich(inlineOf("**b** _i_ `c`"), {}, DEFAULT_OPTIONS);
    expect(els).toEqual([
      { type: "text", text: "b", style: { bold: true } },
      { type: "text", text: " " },
      { type: "text", text: "i", style: { italic: true } },
      { type: "text", text: " " },
      { type: "text", text: "c", style: { code: true } },
    ]);
  });

  it("maps links", () => {
    const els = phrasingToRich(inlineOf("[docs](https://x.com)"), {}, DEFAULT_OPTIONS);
    expect(els).toEqual([{ type: "link", url: "https://x.com", text: "docs" }]);
  });

  it("splits emoji shortcodes into emoji elements", () => {
    const els = phrasingToRich(inlineOf("hi :mag: there"), {}, DEFAULT_OPTIONS);
    expect(els).toEqual([
      { type: "text", text: "hi " },
      { type: "emoji", name: "mag" },
      { type: "text", text: " there" },
    ]);
  });

  it("collectPlainText flattens to a string", () => {
    expect(collectPlainText(inlineOf("**b** and [l](https://x.com)"))).toBe("b and l");
  });
});
