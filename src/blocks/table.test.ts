import { describe, it, expect } from "vitest";
import type { Table } from "mdast";
import { parse } from "../parse.js";
import { tableToBlock } from "./table.js";
import { DEFAULT_OPTIONS } from "../types.js";

function tableOf(md: string): Table {
  const node = parse(md).children[0];
  if (node?.type !== "table") throw new Error("expected table");
  return node;
}

describe("tableToBlock", () => {
  it("maps rows to rich_text cells and alignment to column_settings", () => {
    const block = tableToBlock(tableOf("| a | b |\n| :- | -: |\n| 1 | 2 |\n"), DEFAULT_OPTIONS, []);
    expect(block.type).toBe("table");
    expect(block.column_settings).toEqual([{ align: "left" }, { align: "right" }]);
    expect(block.rows).toHaveLength(2);
    expect(block.rows[0]?.[0]).toEqual({ type: "rich_text", elements: [{ type: "rich_text_section", elements: [{ type: "text", text: "a" }] }] });
  });

  it("defaults missing alignment to left", () => {
    const block = tableToBlock(tableOf("| a | b |\n| - | - |\n| 1 | 2 |\n"), DEFAULT_OPTIONS, []);
    expect(block.column_settings).toEqual([{ align: "left" }, { align: "left" }]);
  });

  it("maps center alignment", () => {
    const block = tableToBlock(tableOf("| a |\n| :-: |\n| 1 |\n"), DEFAULT_OPTIONS, []);
    expect(block.column_settings).toEqual([{ align: "center" }]);
  });
});
