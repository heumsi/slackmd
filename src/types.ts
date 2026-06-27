// ---- options ----
export type Engine = "rich_text" | "markdown";
export type TaskListStyle = "unicode" | "emoji";

export interface SlackmdOptions {
  engine?: Engine;
  headerLevel?: number; // 1..6
  taskList?: TaskListStyle;
}

export type ResolvedOptions = Required<SlackmdOptions>;

export const DEFAULT_OPTIONS: ResolvedOptions = {
  engine: "rich_text",
  headerLevel: 2,
  taskList: "unicode",
};

// ---- warnings ----
export interface Warning {
  code: string;
  message: string;
  line?: number;
}

// ---- text objects ----
export interface PlainText { type: "plain_text"; text: string; emoji?: boolean; }
export interface Mrkdwn { type: "mrkdwn"; text: string; verbatim?: boolean; }

// ---- rich_text inline ----
export interface RtStyle { bold?: boolean; italic?: boolean; strike?: boolean; code?: boolean; }
export interface RtText { type: "text"; text: string; style?: RtStyle; }
export interface RtLink { type: "link"; url: string; text?: string; style?: RtStyle; }
export interface RtEmoji { type: "emoji"; name: string; }
export type RtInline = RtText | RtLink | RtEmoji;

// ---- rich_text sub-blocks ----
export interface RtSection { type: "rich_text_section"; elements: RtInline[]; }
export interface RtList {
  type: "rich_text_list";
  style: "bullet" | "ordered";
  indent: number;
  elements: RtSection[];
  offset?: number;
}
export interface RtQuote { type: "rich_text_quote"; elements: RtInline[]; }
export interface RtPreformatted { type: "rich_text_preformatted"; elements: RtInline[]; }
export type RtBlockElement = RtSection | RtList | RtQuote | RtPreformatted;
export interface RichTextBlock { type: "rich_text"; elements: RtBlockElement[]; }

// ---- standalone blocks ----
export interface HeaderBlock { type: "header"; text: PlainText; }
export interface DividerBlock { type: "divider"; }
export interface ImageBlock { type: "image"; image_url: string; alt_text: string; title?: PlainText; }

export interface ButtonElement {
  type: "button";
  text: PlainText;
  url?: string;
  value?: string;
  style?: "primary" | "danger";
  action_id?: string;
}
export interface ActionsBlock { type: "actions"; elements: ButtonElement[]; }

export interface ContextImageElement { type: "image"; image_url: string; alt_text: string; }
export interface ContextBlock { type: "context"; elements: Array<Mrkdwn | PlainText | ContextImageElement>; }

export interface SectionBlock { type: "section"; text?: Mrkdwn | PlainText; fields?: Array<Mrkdwn | PlainText>; }

// ---- new blocks (not in @slack/types) ----
export interface TableCellRawText { type: "raw_text"; text: string; }
export interface TableCellRawNumber { type: "raw_number"; text: string; }
export interface TableCellRichText { type: "rich_text"; elements: RtSection[]; }
export type TableCell = TableCellRawText | TableCellRawNumber | TableCellRichText;
export interface TableColumnSetting { align?: "left" | "center" | "right"; is_wrapped?: boolean; }
export interface TableBlock { type: "table"; rows: TableCell[][]; column_settings?: TableColumnSetting[]; }

export interface MarkdownBlock { type: "markdown"; text: string; }

// ---- union + result ----
export type Block =
  | HeaderBlock
  | DividerBlock
  | ImageBlock
  | ActionsBlock
  | ContextBlock
  | SectionBlock
  | RichTextBlock
  | TableBlock
  | MarkdownBlock;

export interface SlackmdResult { blocks: Block[]; warnings: Warning[]; }
