import type { List, ListItem, PhrasingContent } from "mdast";
import { phrasingToRich } from "../inline.js";
import type { ResolvedOptions, RichTextBlock, RtBlockElement, RtInline, RtSection, Warning } from "../types.js";

function itemSection(item: ListItem, opts: ResolvedOptions, warnings: Warning[]): { section: RtSection; nested: List[] } {
  const inline: PhrasingContent[] = [];
  const nested: List[] = [];
  for (const child of item.children) {
    if (child.type === "list") nested.push(child);
    else if (child.type === "paragraph") inline.push(...child.children);
    else warnings.push({ code: "LIST_ITEM_FLATTENED", message: `Non-paragraph content in a list item was dropped.` });
  }

  let elements = phrasingToRich(inline, {}, opts);

  if (item.checked != null) {
    if (opts.taskList === "emoji") {
      const prefix: RtInline[] = [{ type: "emoji", name: item.checked ? "white_check_mark" : "white_large_square" }, { type: "text", text: " " }];
      elements = [...prefix, ...elements];
    } else {
      // Unicode mode: prepend checkbox to first text element
      const checkbox = item.checked ? "☑ " : "☐ ";
      if (elements.length > 0 && elements[0]?.type === "text") {
        elements[0] = { ...elements[0], text: checkbox + elements[0].text };
      } else {
        elements.unshift({ type: "text", text: checkbox });
      }
    }
  }

  return { section: { type: "rich_text_section", elements }, nested };
}

function walk(list: List, indent: number, out: RtBlockElement[], opts: ResolvedOptions, warnings: Warning[]): void {
  const style: "bullet" | "ordered" = list.ordered ? "ordered" : "bullet";
  let buffer: RtSection[] = [];
  const flush = (): void => {
    if (buffer.length === 0) return;
    const el: { type: "rich_text_list"; style: "bullet" | "ordered"; indent: number; elements: RtSection[]; offset?: number } = {
      type: "rich_text_list",
      style,
      indent,
      elements: buffer,
    };
    if (list.ordered && typeof list.start === "number" && list.start !== 1) {
      el.offset = list.start - 1;
    }
    out.push(el);
    buffer = [];
  };
  for (const item of list.children) {
    const { section, nested } = itemSection(item, opts, warnings);
    buffer.push(section);
    if (nested.length > 0) {
      flush();
      for (const n of nested) walk(n, indent + 1, out, opts, warnings);
    }
  }
  flush();
}

export function listToBlock(node: List, opts: ResolvedOptions, warnings: Warning[]): RichTextBlock {
  const elements: RtBlockElement[] = [];
  walk(node, 0, elements, opts, warnings);
  return { type: "rich_text", elements };
}
