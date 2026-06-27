import { describe, it, expect } from "vitest";
import { applyLimits } from "./limits.js";
import type { Block, Warning } from "./types.js";

describe("applyLimits", () => {
  it("warns when over 50 blocks", () => {
    const blocks: Block[] = Array.from({ length: 51 }, () => ({ type: "divider" }));
    const warnings: Warning[] = [];
    applyLimits(blocks, warnings);
    expect(warnings.some((w) => w.code === "BLOCK_LIMIT_EXCEEDED")).toBe(true);
  });

  it("passes through when within limits", () => {
    const blocks: Block[] = [{ type: "divider" }];
    const warnings: Warning[] = [];
    expect(applyLimits(blocks, warnings)).toEqual(blocks);
    expect(warnings).toHaveLength(0);
  });

  it("returns blocks unchanged when over the limit", () => {
    const blocks: Block[] = Array.from({ length: 51 }, () => ({ type: "divider" }));
    expect(applyLimits(blocks, [])).toBe(blocks);
  });
});
