import type { Heading } from "mdast";
import { collectPlainText, phrasingToRich } from "../inline.js";
import type { Block, ResolvedOptions, Warning } from "../types.js";

export function headingToBlocks(node: Heading, opts: ResolvedOptions, warnings: Warning[]): Block[] {
  const text = collectPlainText(node.children);
  if (!text.trim()) return [];
  const useHeader = node.depth <= opts.headerLevel;
  const simple = node.children.every((c) => c.type === "text");

  if (useHeader && simple && text.length <= 150) {
    return [{ type: "header", text: { type: "plain_text", text, emoji: true } }];
  }

  if (useHeader && !simple) {
    warnings.push({ code: "HEADER_FALLBACK_BOLD", message: `Heading with inline formatting rendered as bold text: "${text.slice(0, 40)}".` });
  } else if (useHeader && text.length > 150) {
    warnings.push({ code: "HEADER_TRUNCATED", message: `Heading exceeds 150 chars; rendered as bold text instead of a header block.` });
  }

  return [
    { type: "rich_text", elements: [{ type: "rich_text_section", elements: phrasingToRich(node.children, { bold: true }, opts) }] },
  ];
}
