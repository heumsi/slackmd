import { describe, it, expect } from "vitest";
import type { ContainerDirective } from "mdast-util-directive";
import { parse } from "../parse.js";
import { directiveToBlocks } from "./directives.js";
import { DEFAULT_OPTIONS } from "../types.js";

function directiveOf(md: string): ContainerDirective {
  const node = parse(md).children[0];
  if (node?.type !== "containerDirective") throw new Error("expected containerDirective");
  return node;
}

describe("directiveToBlocks", () => {
  it("maps buttons to an actions block", () => {
    const blocks = directiveToBlocks(directiveOf(":::buttons\n::button[Go]{url=https://x.com style=primary}\n:::\n"), DEFAULT_OPTIONS, []);
    expect(blocks).toEqual([
      { type: "actions", elements: [{ type: "button", text: { type: "plain_text", text: "Go", emoji: true }, url: "https://x.com", style: "primary" }] },
    ]);
  });

  it("maps context to a context block with mrkdwn", () => {
    const blocks = directiveOf(":::context\nsent by *bot*\n:::\n");
    const out = directiveToBlocks(blocks, DEFAULT_OPTIONS, []);
    expect(out).toEqual([{ type: "context", elements: [{ type: "mrkdwn", text: "sent by _bot_" }] }]);
  });

  it("maps fields list items to section fields", () => {
    const out = directiveToBlocks(directiveOf(":::fields\n- 상태: ok\n- 담당: me\n:::\n"), DEFAULT_OPTIONS, []);
    expect(out).toEqual([{ type: "section", fields: [{ type: "mrkdwn", text: "상태: ok" }, { type: "mrkdwn", text: "담당: me" }] }]);
  });

  it("maps callout to a quote with a level emoji", () => {
    const out = directiveToBlocks(directiveOf(":::callout{level=warning}\nbe careful\n:::\n"), DEFAULT_OPTIONS, []);
    expect(out[0]).toEqual({
      type: "rich_text",
      elements: [{ type: "rich_text_quote", elements: [{ type: "text", text: "⚠️ " }, { type: "text", text: "be careful" }] }],
    });
  });
});
