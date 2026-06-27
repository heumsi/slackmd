import { describe, it, expect } from "vitest";
import type { PhrasingContent } from "mdast";
import { parse } from "./parse.js";
import { phrasingToMrkdwn } from "./mrkdwn.js";

function inlineOf(md: string): PhrasingContent[] {
  const para = parse(md).children[0];
  if (para?.type !== "paragraph") throw new Error("expected paragraph");
  return para.children;
}

describe("phrasingToMrkdwn", () => {
  it("uses Slack mrkdwn markers", () => {
    expect(phrasingToMrkdwn(inlineOf("**b** _i_ ~~s~~ `c`"))).toBe("*b* _i_ ~s~ `c`");
  });

  it("uses Slack link syntax", () => {
    expect(phrasingToMrkdwn(inlineOf("[docs](https://x.com)"))).toBe("<https://x.com|docs>");
  });
});
