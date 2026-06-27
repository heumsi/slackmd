import type { Blockquote, Code, Image, Paragraph, PhrasingContent } from "mdast";
import { collectPlainText, phrasingToRich } from "../inline.js";
import type { Block, DividerBlock, ImageBlock, ResolvedOptions, RichTextBlock, RtInline, Warning } from "../types.js";

export function blockquoteToBlock(node: Blockquote, opts: ResolvedOptions, warnings: Warning[]): RichTextBlock {
  const inline: RtInline[] = [];
  let flattened = false;
  node.children.forEach((child, i) => {
    if (i > 0) inline.push({ type: "text", text: "\n" });
    if (child.type === "paragraph") inline.push(...phrasingToRich(child.children, {}, opts));
    else {
      flattened = true;
      inline.push({ type: "text", text: collectPlainText((child as { children?: PhrasingContent[] }).children ?? []) });
    }
  });
  if (flattened) warnings.push({ code: "QUOTE_FLATTENED", message: "Block content inside a blockquote was flattened to text." });
  return { type: "rich_text", elements: [{ type: "rich_text_quote", elements: inline }] };
}

export function codeToBlock(node: Code): RichTextBlock {
  return { type: "rich_text", elements: [{ type: "rich_text_preformatted", elements: [{ type: "text", text: node.value }] }] };
}

export function thematicBreakToBlock(): DividerBlock {
  return { type: "divider" };
}

export function imageToBlock(node: Image): ImageBlock {
  const block: ImageBlock = { type: "image", image_url: node.url, alt_text: node.alt ?? "" };
  if (node.title) block.title = { type: "plain_text", text: node.title };
  return block;
}

export function paragraphToBlocks(node: Paragraph, opts: ResolvedOptions, warnings: Warning[]): Block[] {
  const out: Block[] = [];
  let run: PhrasingContent[] = [];
  const flush = (): void => {
    if (run.length === 0) return;
    const els = phrasingToRich(run, {}, opts);
    if (els.length > 0) out.push({ type: "rich_text", elements: [{ type: "rich_text_section", elements: els }] });
    run = [];
  };
  for (const child of node.children) {
    if (child.type === "image") {
      flush();
      out.push(imageToBlock(child));
    } else {
      run.push(child);
    }
  }
  flush();
  return out;
}
