import { parse as parseYaml } from "yaml";
import type { Root } from "mdast";
import {
  DEFAULT_OPTIONS,
  type Engine,
  type ResolvedOptions,
  type SlackmdOptions,
  type TaskListStyle,
  type Warning,
} from "./types.js";

const KNOWN_KEYS = new Set(["engine", "headerLevel", "taskList"]);

function extractFrontmatter(tree: Root, warnings: Warning[]): SlackmdOptions {
  const node = tree.children.find((c) => c.type === "yaml");
  if (!node || node.type !== "yaml") return {};
  let data: Record<string, unknown> = {};
  try {
    const parsed = parseYaml(node.value) as unknown;
    if (parsed && typeof parsed === "object") data = parsed as Record<string, unknown>;
  } catch {
    warnings.push({ code: "FRONTMATTER_PARSE_ERROR", message: "Frontmatter is not valid YAML; ignored." });
    return {};
  }
  const out: SlackmdOptions = {};
  for (const [key, value] of Object.entries(data)) {
    if (!KNOWN_KEYS.has(key)) {
      warnings.push({ code: "UNKNOWN_FRONTMATTER_KEY", message: `Unknown frontmatter key "${key}" ignored.` });
      continue;
    }
    if (key === "engine" && (value === "rich_text" || value === "markdown")) out.engine = value as Engine;
    else if (key === "headerLevel" && typeof value === "number") out.headerLevel = value;
    else if (key === "taskList" && (value === "unicode" || value === "emoji")) out.taskList = value as TaskListStyle;
    else warnings.push({ code: "INVALID_FRONTMATTER_VALUE", message: `Invalid value for "${key}" ignored.` });
  }
  return out;
}

function stripUndefined(o: SlackmdOptions): SlackmdOptions {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as SlackmdOptions;
}

export function resolveOptions(
  tree: Root,
  caller: SlackmdOptions,
): { options: ResolvedOptions; warnings: Warning[] } {
  const warnings: Warning[] = [];
  const fm = extractFrontmatter(tree, warnings);
  const options: ResolvedOptions = { ...DEFAULT_OPTIONS, ...stripUndefined(fm), ...stripUndefined(caller) };
  return { options, warnings };
}
