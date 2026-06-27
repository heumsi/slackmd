import type { Block, Warning } from "./types.js";

const MAX_BLOCKS = 50;

export function applyLimits(blocks: Block[], warnings: Warning[]): Block[] {
  if (blocks.length > MAX_BLOCKS) {
    warnings.push({
      code: "BLOCK_LIMIT_EXCEEDED",
      message: `Output has ${blocks.length} blocks; Slack messages allow ${MAX_BLOCKS}. Split into multiple messages.`,
    });
  }
  return blocks;
}
