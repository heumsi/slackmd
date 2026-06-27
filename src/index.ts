import { parse } from "./parse.js";
import { resolveOptions } from "./options.js";
import { richTextEngine } from "./engines/richText.js";
import { markdownEngine } from "./engines/markdown.js";
import { applyLimits } from "./limits.js";
import type { SlackmdOptions, SlackmdResult, Warning } from "./types.js";

export const VERSION = "0.0.0";

export function slackmd(md: string, options: SlackmdOptions = {}): SlackmdResult {
  const tree = parse(md);
  const { options: opts, warnings: optionWarnings } = resolveOptions(tree, options);
  const warnings: Warning[] = [...optionWarnings];
  const engine = opts.engine === "markdown" ? markdownEngine : richTextEngine;
  const blocks = applyLimits(engine(tree, opts, warnings), warnings);
  return { blocks, warnings };
}

export type {
  Block, SlackmdOptions, SlackmdResult, Warning, Engine, TaskListStyle,
} from "./types.js";
