import type { ContainerDirective, LeafDirective, TextDirective } from "mdast-util-directive";
import type { List, Paragraph, PhrasingContent } from "mdast";
import { collectPlainText, phrasingToRich } from "../inline.js";
import { phrasingToMrkdwn } from "../mrkdwn.js";
import type {
  ActionsBlock, Block, ButtonElement, ContextBlock, Mrkdwn, ResolvedOptions, RtInline, SectionBlock, Warning,
} from "../types.js";

type Directive = ContainerDirective | LeafDirective | TextDirective;

const CALLOUT_EMOJI: Record<string, string> = {
  info: "ℹ️", warning: "⚠️", error: "⛔", success: "✅", note: "📝",
};

function attr(node: { attributes?: Record<string, string | null | undefined> | null }, key: string): string | undefined {
  const v = node.attributes?.[key];
  return v == null ? undefined : v;
}

function buttons(node: ContainerDirective, warnings: Warning[]): Block[] {
  const elements: ButtonElement[] = [];
  for (const child of node.children) {
    if (child.type === "leafDirective" && child.name === "button") {
      const label = collectPlainText(child.children as PhrasingContent[]);
      const btn: ButtonElement = { type: "button", text: { type: "plain_text", text: label, emoji: true } };
      const url = attr(child, "url");
      const value = attr(child, "value");
      const style = attr(child, "style");
      if (url) btn.url = url;
      if (value) btn.value = value;
      if (style === "primary" || style === "danger") btn.style = style;
      elements.push(btn);
    }
  }
  if (elements.length === 0) {
    warnings.push({ code: "EMPTY_BUTTONS", message: "buttons directive had no ::button children." });
    return [];
  }
  return [{ type: "actions", elements } satisfies ActionsBlock];
}

function context(node: ContainerDirective, warnings: Warning[]): Block[] {
  const elements: ContextBlock["elements"] = [];
  for (const child of node.children) {
    if (child.type === "paragraph") {
      for (const c of child.children) {
        if (c.type === "image") elements.push({ type: "image", image_url: c.url, alt_text: c.alt ?? "" });
      }
      const text = phrasingToMrkdwn(child.children.filter((c) => c.type !== "image") as PhrasingContent[]);
      if (text.trim()) elements.unshift({ type: "mrkdwn", text } satisfies Mrkdwn);
    }
  }
  if (elements.length === 0) {
    warnings.push({ code: "EMPTY_CONTEXT", message: "context directive had no content." });
    return [];
  }
  return [{ type: "context", elements }];
}

function fields(node: ContainerDirective, warnings: Warning[]): Block[] {
  const items: string[] = [];
  for (const child of node.children) {
    if (child.type === "list") {
      for (const item of (child as List).children) {
        const para = item.children.find((c) => c.type === "paragraph") as Paragraph | undefined;
        if (para) items.push(phrasingToMrkdwn(para.children));
      }
    } else if (child.type === "paragraph") {
      for (const line of phrasingToMrkdwn((child as Paragraph).children).split("\n")) {
        if (line.trim()) items.push(line);
      }
    }
  }
  let fieldItems = items;
  if (fieldItems.length === 0) {
    warnings.push({ code: "EMPTY_FIELDS", message: "fields directive had no items." });
    return [];
  }
  if (fieldItems.length > 10) {
    warnings.push({ code: "FIELDS_TRUNCATED", message: "fields directive exceeded 10 items; extras dropped." });
    fieldItems = fieldItems.slice(0, 10);
  }
  return [{ type: "section", fields: fieldItems.map((text) => ({ type: "mrkdwn", text })) } satisfies SectionBlock];
}

function callout(node: ContainerDirective, opts: ResolvedOptions): Block[] {
  const level = attr(node, "level") ?? "note";
  const emoji = CALLOUT_EMOJI[level] ?? CALLOUT_EMOJI.note!;
  const inline: RtInline[] = [{ type: "text", text: `${emoji} ` }];
  let seenParagraph = false;
  for (const child of node.children) {
    if (child.type === "paragraph") {
      if (seenParagraph) inline.push({ type: "text", text: "\n" });
      inline.push(...phrasingToRich(child.children, {}, opts));
      seenParagraph = true;
    }
  }
  return [{ type: "rich_text", elements: [{ type: "rich_text_quote", elements: inline }] }];
}

export function directiveToBlocks(node: Directive, opts: ResolvedOptions, warnings: Warning[]): Block[] {
  if (node.type !== "containerDirective") return [];
  switch (node.name) {
    case "buttons": return buttons(node, warnings);
    case "context": return context(node, warnings);
    case "fields": return fields(node, warnings);
    case "callout": return callout(node, opts);
    default:
      warnings.push({ code: "UNKNOWN_DIRECTIVE", message: `Unknown directive ":::${node.name}" ignored.` });
      return [];
  }
}
