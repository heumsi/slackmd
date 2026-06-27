import type { Table, AlignType } from "mdast";
import { phrasingToRich } from "../inline.js";
import type { ResolvedOptions, TableBlock, TableCell, TableColumnSetting, Warning } from "../types.js";

const MAX_ROWS = 100;
const MAX_COLS = 20;

function align(a: AlignType): TableColumnSetting {
  if (a === "center") return { align: "center" };
  if (a === "right") return { align: "right" };
  return { align: "left" };
}

export function tableToBlock(node: Table, opts: ResolvedOptions, warnings: Warning[]): TableBlock {
  let rows = node.children.map((row) =>
    row.children.map<TableCell>((cell) => ({
      type: "rich_text",
      elements: [{ type: "rich_text_section", elements: phrasingToRich(cell.children, {}, opts) }],
    })),
  );

  if (rows.length > MAX_ROWS) {
    warnings.push({ code: "TABLE_ROWS_TRUNCATED", message: `Table exceeded ${MAX_ROWS} rows; extra rows dropped.` });
    rows = rows.slice(0, MAX_ROWS);
  }
  if (rows.some((r) => r.length > MAX_COLS)) {
    warnings.push({ code: "TABLE_COLS_TRUNCATED", message: `Table exceeded ${MAX_COLS} columns; extra cells dropped.` });
    rows = rows.map((r) => r.slice(0, MAX_COLS));
  }

  const columns = (node.align?.length ?? 0) > 0 ? node.align! : (rows[0]?.map(() => null) ?? []);
  return { type: "table", rows, column_settings: columns.map(align) };
}
