import type { PhrasingContent } from "mdast";
import { collectPlainText } from "./inline.js";

export function phrasingToMrkdwn(nodes: PhrasingContent[]): string {
  let s = "";
  for (const node of nodes) {
    switch (node.type) {
      case "text": s += node.value; break;
      case "inlineCode": s += "`" + node.value + "`"; break;
      case "strong": s += "*" + phrasingToMrkdwn(node.children) + "*"; break;
      case "emphasis": s += "_" + phrasingToMrkdwn(node.children) + "_"; break;
      case "delete": s += "~" + phrasingToMrkdwn(node.children) + "~"; break;
      case "break": s += "\n"; break;
      case "link": s += "<" + node.url + "|" + collectPlainText(node.children) + ">"; break;
      case "image": s += node.alt ?? ""; break;
      default: break;
    }
  }
  return s;
}
