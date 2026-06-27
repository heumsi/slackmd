import type { Root } from "mdast";
import { headingToBlocks } from "../blocks/heading.js";
import { listToBlock } from "../blocks/list.js";
import { blockquoteToBlock, codeToBlock, paragraphToBlocks, thematicBreakToBlock } from "../blocks/simple.js";
import { tableToBlock } from "../blocks/table.js";
import { directiveToBlocks } from "../blocks/directives.js";
import type { Block, ResolvedOptions, Warning } from "../types.js";

export function richTextEngine(tree: Root, opts: ResolvedOptions, warnings: Warning[]): Block[] {
  const blocks: Block[] = [];
  for (const node of tree.children) {
    switch (node.type) {
      case "yaml": break;
      case "heading": blocks.push(...headingToBlocks(node, opts, warnings)); break;
      case "paragraph": blocks.push(...paragraphToBlocks(node, opts, warnings)); break;
      case "list": blocks.push(listToBlock(node, opts, warnings)); break;
      case "blockquote": blocks.push(blockquoteToBlock(node, opts, warnings)); break;
      case "code": blocks.push(codeToBlock(node)); break;
      case "thematicBreak": blocks.push(thematicBreakToBlock()); break;
      case "table": blocks.push(tableToBlock(node, opts, warnings)); break;
      case "containerDirective":
      case "leafDirective":
      case "textDirective": blocks.push(...directiveToBlocks(node, opts, warnings)); break;
      case "html": warnings.push({ code: "HTML_STRIPPED", message: "Raw HTML was stripped." }); break;
      default: break;
    }
  }
  return blocks;
}
