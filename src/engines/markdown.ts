import { unified } from "unified";
import remarkGfm from "remark-gfm";
import remarkStringify from "remark-stringify";
import type { Image, Paragraph, Root, RootContent } from "mdast";
import { imageToBlock } from "../blocks/simple.js";
import { directiveToBlocks } from "../blocks/directives.js";
import type { Block, MarkdownBlock, ResolvedOptions, Warning } from "../types.js";

const MAX_MD_CHARS = 12000;

const stringifier = unified().use(remarkGfm).use(remarkStringify, { bullet: "-", fences: true });

function serialize(nodes: RootContent[]): string {
  if (nodes.length === 0) return "";
  const root: Root = { type: "root", children: nodes };
  return stringifier.stringify(root).trimEnd();
}

function loneImage(node: RootContent): Image | null {
  if (node.type !== "paragraph") return null;
  const p = node as Paragraph;
  if (p.children.length === 1 && p.children[0]?.type === "image") return p.children[0] as Image;
  return null;
}

function isDirective(node: RootContent): boolean {
  return node.type === "containerDirective" || node.type === "leafDirective" || node.type === "textDirective";
}

function emitMarkdown(text: string, out: Block[], warnings: Warning[]): void {
  if (!text.trim()) return;
  if (text.length <= MAX_MD_CHARS) {
    out.push({ type: "markdown", text } satisfies MarkdownBlock);
    return;
  }
  warnings.push({ code: "MARKDOWN_BLOCK_CHAR_LIMIT", message: `Markdown content exceeded ${MAX_MD_CHARS} chars; split into multiple blocks.` });
  for (const chunk of text.split("\n\n").reduce<string[]>((acc, para) => {
    const lastIndex = acc.length - 1;
    const last = acc[lastIndex];
    if (last !== undefined && last.length + para.length + 2 <= MAX_MD_CHARS) acc[lastIndex] = `${last}\n\n${para}`;
    else acc.push(para);
    return acc;
  }, [])) {
    out.push({ type: "markdown", text: chunk } satisfies MarkdownBlock);
  }
}

export function markdownEngine(tree: Root, opts: ResolvedOptions, warnings: Warning[]): Block[] {
  const out: Block[] = [];
  let buffer: RootContent[] = [];
  const flush = (): void => {
    emitMarkdown(serialize(buffer), out, warnings);
    buffer = [];
  };

  for (const node of tree.children) {
    if (node.type === "yaml") continue;
    const img = loneImage(node);
    if (img) {
      flush();
      out.push(imageToBlock(img));
    } else if (isDirective(node)) {
      flush();
      out.push(...directiveToBlocks(node as Parameters<typeof directiveToBlocks>[0], opts, warnings));
    } else {
      buffer.push(node);
    }
  }
  flush();
  return out;
}
