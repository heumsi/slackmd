import type { PhrasingContent } from "mdast";
import type { ResolvedOptions, RtInline, RtStyle } from "./types.js";

const EMOJI_RE = /:([a-z0-9][a-z0-9_+-]*):/g;

function styleOrUndefined(style: RtStyle): RtStyle | undefined {
  return Object.keys(style).length > 0 ? style : undefined;
}

function pushText(out: RtInline[], text: string, style: RtStyle, allowEmoji: boolean): void {
  if (!text) return;
  if (!allowEmoji) {
    out.push({ type: "text", text, ...(styleOrUndefined(style) ? { style } : {}) });
    return;
  }
  let last = 0;
  for (const m of text.matchAll(EMOJI_RE)) {
    const start = m.index ?? 0;
    if (start > last) out.push({ type: "text", text: text.slice(last, start), ...(styleOrUndefined(style) ? { style } : {}) });
    out.push({ type: "emoji", name: m[1]! });
    last = start + m[0].length;
  }
  if (last < text.length) out.push({ type: "text", text: text.slice(last), ...(styleOrUndefined(style) ? { style } : {}) });
}

export function collectPlainText(nodes: PhrasingContent[]): string {
  let s = "";
  for (const node of nodes) {
    switch (node.type) {
      case "text":
      case "inlineCode": s += node.value; break;
      case "break": s += "\n"; break;
      case "image": s += node.alt ?? ""; break;
      case "strong":
      case "emphasis":
      case "delete":
      case "link": s += collectPlainText(node.children as PhrasingContent[]); break;
      default: break;
    }
  }
  return s;
}

export function phrasingToRich(nodes: PhrasingContent[], style: RtStyle, opts: ResolvedOptions): RtInline[] {
  const out: RtInline[] = [];
  for (const node of nodes) {
    switch (node.type) {
      case "text": pushText(out, node.value, style, true); break;
      case "inlineCode": pushText(out, node.value, { ...style, code: true }, false); break;
      case "strong": out.push(...phrasingToRich(node.children, { ...style, bold: true }, opts)); break;
      case "emphasis": out.push(...phrasingToRich(node.children, { ...style, italic: true }, opts)); break;
      case "delete": out.push(...phrasingToRich(node.children, { ...style, strike: true }, opts)); break;
      case "break": pushText(out, "\n", style, false); break;
      case "link": {
        const link: RtInline = { type: "link", url: node.url, text: collectPlainText(node.children) };
        if (styleOrUndefined(style)) (link as { style?: RtStyle }).style = style;
        out.push(link);
        break;
      }
      case "image": pushText(out, node.alt ?? "", style, true); break;
      default: break;
    }
  }
  return out;
}
