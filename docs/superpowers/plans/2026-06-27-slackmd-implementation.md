# slackmd Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `@heumsi/slackmd`, a TypeScript library + CLI that converts Markdown into Slack Block Kit JSON, with a default `rich_text` engine and an optional `markdown` engine.

**Architecture:** Parse Markdown to an mdast tree (unified/remark), walk top-level nodes through an engine that dispatches each node to a focused block handler, then post-process for Slack limits. Inline content is converted by a shared `inline`/`mrkdwn` pair so every block handler reuses it. Pure functions throughout: `slackmd(md, options) → { blocks, warnings }`.

**Tech Stack:** TypeScript (ESM, Node 20+), unified + remark-parse/gfm/directive/frontmatter/stringify, yaml, commander, tsup (build), vitest (test).

## Global Constraints

- Package name: `@heumsi/slackmd`; CLI bin name: `slackmd`.
- Language: TypeScript, ESM (`"type": "module"`), Node `>=20`.
- Target surface: Slack **message** (`chat.postMessage`). Only emit message-safe blocks: `header`, `divider`, `image`, `rich_text`, `section`, `context`, `actions`, `table`, `markdown`. Never emit `alert`/`input` (modal-only).
- Engines: `rich_text` (default) and `markdown`. Option precedence: **caller option > frontmatter > built-in default**.
- Defaults: `engine: "rich_text"`, `headerLevel: 2`, `taskList: "unicode"`.
- All public conversion is a pure function returning `{ blocks, warnings }`; never throw on best-effort conversion — collect a `Warning` instead.
- TDD: every task writes a failing test first, then minimal code, then commits.
- Test imports are explicit: `import { describe, it, expect } from "vitest";`.

---

### Task 1: Project scaffolding

**Files:**
- Create: `package.json`, `tsconfig.json`, `tsup.config.ts`, `vitest.config.ts`
- Create: `src/index.ts` (placeholder), `src/smoke.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: a working `npm test` / `npm run build` / `npm run typecheck` toolchain and the `src/` root.

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "@heumsi/slackmd",
  "version": "0.0.0",
  "description": "Convert Markdown to Slack Block Kit JSON. Inspired by emailmd.",
  "type": "module",
  "license": "MIT",
  "bin": { "slackmd": "./dist/cli.js" },
  "main": "./dist/index.cjs",
  "module": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js",
      "require": "./dist/index.cjs"
    }
  },
  "files": ["dist"],
  "engines": { "node": ">=20" },
  "scripts": {
    "build": "tsup",
    "test": "vitest run",
    "test:watch": "vitest",
    "typecheck": "tsc --noEmit",
    "prepublishOnly": "npm run build"
  },
  "dependencies": {
    "commander": "^12.1.0",
    "remark-directive": "^3.0.0",
    "remark-frontmatter": "^5.0.0",
    "remark-gfm": "^4.0.0",
    "remark-parse": "^11.0.0",
    "remark-stringify": "^11.0.0",
    "unified": "^11.0.5",
    "yaml": "^2.5.0"
  },
  "devDependencies": {
    "@slack/types": "^2.14.0",
    "@types/mdast": "^4.0.4",
    "@types/node": "^20.14.0",
    "tsup": "^8.2.0",
    "typescript": "^5.5.0",
    "vitest": "^2.0.0"
  }
}
```

- [ ] **Step 2: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "lib": ["ES2022"],
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "declaration": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "outDir": "dist",
    "rootDir": "src"
  },
  "include": ["src"]
}
```

- [ ] **Step 3: Create `tsup.config.ts`**

```ts
import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts", "src/cli.ts"],
  format: ["esm", "cjs"],
  dts: true,
  clean: true,
  target: "node20",
});
```

- [ ] **Step 4: Create `vitest.config.ts`**

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { include: ["src/**/*.test.ts"] },
});
```

- [ ] **Step 5: Create placeholder `src/index.ts`**

```ts
export const VERSION = "0.0.0";
```

- [ ] **Step 6: Write the smoke test `src/smoke.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { VERSION } from "./index.js";

describe("toolchain", () => {
  it("loads the entry module", () => {
    expect(VERSION).toBe("0.0.0");
  });
});
```

- [ ] **Step 7: Install and run**

Run: `npm install && npm test && npm run typecheck`
Expected: install succeeds; 1 test passes; typecheck reports no errors.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "chore: scaffold slackmd project (ts, esm, tsup, vitest)"
```

---

### Task 2: Core types

**Files:**
- Create: `src/types.ts`
- Test: `src/types.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: all emitted Block Kit types (self-defined for stability) plus `SlackmdOptions`, `Warning`, `SlackmdResult`. Later tasks import these.

> Note: We define our own narrow types for the exact blocks we emit instead of depending on `@slack/types` at the type level. This keeps the package stable against upstream changes and covers the new `table`/`markdown` blocks `@slack/types` may lack. `@slack/types` stays a devDependency for cross-checking only.

- [ ] **Step 1: Write the failing test `src/types.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import type { Block, HeaderBlock, RichTextBlock, Warning, SlackmdResult } from "./types.js";
import { DEFAULT_OPTIONS } from "./types.js";

describe("types", () => {
  it("exposes resolved default options", () => {
    expect(DEFAULT_OPTIONS).toEqual({ engine: "rich_text", headerLevel: 2, taskList: "unicode" });
  });

  it("composes a typed block array", () => {
    const header: HeaderBlock = { type: "header", text: { type: "plain_text", text: "hi", emoji: true } };
    const rt: RichTextBlock = { type: "rich_text", elements: [] };
    const blocks: Block[] = [header, rt];
    const result: SlackmdResult = { blocks, warnings: [] as Warning[] };
    expect(result.blocks).toHaveLength(2);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/types.test.ts`
Expected: FAIL — `Cannot find module './types.js'`.

- [ ] **Step 3: Create `src/types.ts`**

```ts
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/types.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add src/types.ts src/types.test.ts
git commit -m "feat: add core Block Kit and option types"
```

---

### Task 3: Markdown parser

**Files:**
- Create: `src/parse.ts`
- Test: `src/parse.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `parse(md: string): Root` — an mdast `Root` with GFM (tables/tasklists/strikethrough/autolinks), directives, and frontmatter enabled.

- [ ] **Step 1: Write the failing test `src/parse.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { parse } from "./parse.js";

describe("parse", () => {
  it("parses gfm tables", () => {
    const tree = parse("| a | b |\n| - | - |\n| 1 | 2 |\n");
    expect(tree.children[0]?.type).toBe("table");
  });

  it("parses container directives", () => {
    const tree = parse(":::buttons\n::button[Go]{url=https://x.com}\n:::\n");
    expect(tree.children[0]?.type).toBe("containerDirective");
  });

  it("keeps yaml frontmatter as a node", () => {
    const tree = parse("---\nengine: markdown\n---\n\nhi\n");
    expect(tree.children[0]?.type).toBe("yaml");
  });

  it("parses task list items with a checked flag", () => {
    const tree = parse("- [x] done\n- [ ] todo\n");
    const list = tree.children[0];
    expect(list?.type).toBe("list");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/parse.test.ts`
Expected: FAIL — `Cannot find module './parse.js'`.

- [ ] **Step 3: Create `src/parse.ts`**

```ts
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkDirective from "remark-directive";
import remarkFrontmatter from "remark-frontmatter";
import type { Root } from "mdast";

const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkDirective)
  .use(remarkFrontmatter, ["yaml"]);

export function parse(md: string): Root {
  return processor.parse(md) as Root;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/parse.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/parse.ts src/parse.test.ts
git commit -m "feat: add markdown parser (gfm, directives, frontmatter)"
```

---

### Task 4: Options resolution + frontmatter merge

**Files:**
- Create: `src/options.ts`
- Test: `src/options.test.ts`

**Interfaces:**
- Consumes: `parse` (Task 3), `DEFAULT_OPTIONS`/`ResolvedOptions`/`SlackmdOptions`/`Warning` (Task 2).
- Produces: `resolveOptions(tree: Root, caller: SlackmdOptions): { options: ResolvedOptions; warnings: Warning[] }`.

- [ ] **Step 1: Write the failing test `src/options.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { parse } from "./parse.js";
import { resolveOptions } from "./options.js";

describe("resolveOptions", () => {
  it("uses defaults when nothing is set", () => {
    const { options } = resolveOptions(parse("hi"), {});
    expect(options).toEqual({ engine: "rich_text", headerLevel: 2, taskList: "unicode" });
  });

  it("frontmatter overrides defaults", () => {
    const { options } = resolveOptions(parse("---\nengine: markdown\nheaderLevel: 1\n---\nhi"), {});
    expect(options.engine).toBe("markdown");
    expect(options.headerLevel).toBe(1);
  });

  it("caller option overrides frontmatter", () => {
    const { options } = resolveOptions(parse("---\nengine: markdown\n---\nhi"), { engine: "rich_text" });
    expect(options.engine).toBe("rich_text");
  });

  it("warns on unknown frontmatter keys", () => {
    const { warnings } = resolveOptions(parse("---\nnope: 1\n---\nhi"), {});
    expect(warnings.some((w) => w.code === "UNKNOWN_FRONTMATTER_KEY")).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/options.test.ts`
Expected: FAIL — `Cannot find module './options.js'`.

- [ ] **Step 3: Create `src/options.ts`**

```ts
import { parse as parseYaml } from "yaml";
import type { Root } from "mdast";
import {
  DEFAULT_OPTIONS,
  type Engine,
  type ResolvedOptions,
  type SlackmdOptions,
  type TaskListStyle,
  type Warning,
} from "./types.js";

const KNOWN_KEYS = new Set(["engine", "headerLevel", "taskList"]);

function extractFrontmatter(tree: Root, warnings: Warning[]): SlackmdOptions {
  const node = tree.children.find((c) => c.type === "yaml");
  if (!node || node.type !== "yaml") return {};
  let data: Record<string, unknown> = {};
  try {
    const parsed = parseYaml(node.value) as unknown;
    if (parsed && typeof parsed === "object") data = parsed as Record<string, unknown>;
  } catch {
    warnings.push({ code: "FRONTMATTER_PARSE_ERROR", message: "Frontmatter is not valid YAML; ignored." });
    return {};
  }
  const out: SlackmdOptions = {};
  for (const [key, value] of Object.entries(data)) {
    if (!KNOWN_KEYS.has(key)) {
      warnings.push({ code: "UNKNOWN_FRONTMATTER_KEY", message: `Unknown frontmatter key "${key}" ignored.` });
      continue;
    }
    if (key === "engine" && (value === "rich_text" || value === "markdown")) out.engine = value as Engine;
    else if (key === "headerLevel" && typeof value === "number") out.headerLevel = value;
    else if (key === "taskList" && (value === "unicode" || value === "emoji")) out.taskList = value as TaskListStyle;
    else warnings.push({ code: "INVALID_FRONTMATTER_VALUE", message: `Invalid value for "${key}" ignored.` });
  }
  return out;
}

function stripUndefined(o: SlackmdOptions): SlackmdOptions {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as SlackmdOptions;
}

export function resolveOptions(
  tree: Root,
  caller: SlackmdOptions,
): { options: ResolvedOptions; warnings: Warning[] } {
  const warnings: Warning[] = [];
  const fm = extractFrontmatter(tree, warnings);
  const options: ResolvedOptions = { ...DEFAULT_OPTIONS, ...stripUndefined(fm), ...stripUndefined(caller) };
  return { options, warnings };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/options.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/options.ts src/options.test.ts
git commit -m "feat: resolve options with frontmatter precedence"
```

---

### Task 5: Inline conversion (rich_text + mrkdwn)

**Files:**
- Create: `src/inline.ts`, `src/mrkdwn.ts`
- Test: `src/inline.test.ts`, `src/mrkdwn.test.ts`

**Interfaces:**
- Consumes: `RtInline`/`RtStyle` (Task 2), `ResolvedOptions` (Task 2).
- Produces:
  - `phrasingToRich(nodes: PhrasingContent[], style: RtStyle, opts: ResolvedOptions): RtInline[]`
  - `collectPlainText(nodes: PhrasingContent[]): string`
  - `phrasingToMrkdwn(nodes: PhrasingContent[]): string`

- [ ] **Step 1: Write the failing test `src/inline.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import type { PhrasingContent } from "mdast";
import { parse } from "./parse.js";
import { phrasingToRich, collectPlainText } from "./inline.js";
import { DEFAULT_OPTIONS } from "./types.js";

function inlineOf(md: string): PhrasingContent[] {
  const para = parse(md).children[0];
  if (para?.type !== "paragraph") throw new Error("expected paragraph");
  return para.children;
}

describe("phrasingToRich", () => {
  it("maps bold, italic, code", () => {
    const els = phrasingToRich(inlineOf("**b** _i_ `c`"), {}, DEFAULT_OPTIONS);
    expect(els).toEqual([
      { type: "text", text: "b", style: { bold: true } },
      { type: "text", text: " " },
      { type: "text", text: "i", style: { italic: true } },
      { type: "text", text: " " },
      { type: "text", text: "c", style: { code: true } },
    ]);
  });

  it("maps links", () => {
    const els = phrasingToRich(inlineOf("[docs](https://x.com)"), {}, DEFAULT_OPTIONS);
    expect(els).toEqual([{ type: "link", url: "https://x.com", text: "docs" }]);
  });

  it("splits emoji shortcodes into emoji elements", () => {
    const els = phrasingToRich(inlineOf("hi :mag: there"), {}, DEFAULT_OPTIONS);
    expect(els).toEqual([
      { type: "text", text: "hi " },
      { type: "emoji", name: "mag" },
      { type: "text", text: " there" },
    ]);
  });

  it("collectPlainText flattens to a string", () => {
    expect(collectPlainText(inlineOf("**b** and [l](https://x.com)"))).toBe("b and l");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/inline.test.ts`
Expected: FAIL — `Cannot find module './inline.js'`.

- [ ] **Step 3: Create `src/inline.ts`**

```ts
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/inline.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Write the failing test `src/mrkdwn.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import type { PhrasingContent } from "mdast";
import { parse } from "./parse.js";
import { phrasingToMrkdwn } from "./mrkdwn.js";

function inlineOf(md: string): PhrasingContent[] {
  const para = parse(md).children[0];
  if (para?.type !== "paragraph") throw new Error("expected paragraph");
  return para.children;
}

describe("phrasingToMrkdwn", () => {
  it("uses Slack mrkdwn markers", () => {
    expect(phrasingToMrkdwn(inlineOf("**b** _i_ ~~s~~ `c`"))).toBe("*b* _i_ ~s~ `c`");
  });

  it("uses Slack link syntax", () => {
    expect(phrasingToMrkdwn(inlineOf("[docs](https://x.com)"))).toBe("<https://x.com|docs>");
  });
});
```

- [ ] **Step 6: Run test to verify it fails**

Run: `npx vitest run src/mrkdwn.test.ts`
Expected: FAIL — `Cannot find module './mrkdwn.js'`.

- [ ] **Step 7: Create `src/mrkdwn.ts`**

```ts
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
```

- [ ] **Step 8: Run test to verify it passes**

Run: `npx vitest run src/mrkdwn.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 9: Commit**

```bash
git add src/inline.ts src/inline.test.ts src/mrkdwn.ts src/mrkdwn.test.ts
git commit -m "feat: convert inline markdown to rich_text and mrkdwn"
```

---

### Task 6: Heading handler

**Files:**
- Create: `src/blocks/heading.ts`
- Test: `src/blocks/heading.test.ts`

**Interfaces:**
- Consumes: `phrasingToRich`/`collectPlainText` (Task 5), `Block`/`Warning`/`ResolvedOptions` (Task 2).
- Produces: `headingToBlocks(node: Heading, opts: ResolvedOptions, warnings: Warning[]): Block[]`.

- [ ] **Step 1: Write the failing test `src/blocks/heading.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import type { Heading } from "mdast";
import { parse } from "../parse.js";
import { headingToBlocks } from "./heading.js";
import { DEFAULT_OPTIONS, type Warning } from "../types.js";

function headingOf(md: string): Heading {
  const node = parse(md).children[0];
  if (node?.type !== "heading") throw new Error("expected heading");
  return node;
}

describe("headingToBlocks", () => {
  it("maps H1 to a header block", () => {
    const blocks = headingToBlocks(headingOf("# Title"), DEFAULT_OPTIONS, []);
    expect(blocks).toEqual([{ type: "header", text: { type: "plain_text", text: "Title", emoji: true } }]);
  });

  it("maps H3 to a bold rich_text section", () => {
    const blocks = headingToBlocks(headingOf("### Sub"), DEFAULT_OPTIONS, []);
    expect(blocks).toEqual([
      { type: "rich_text", elements: [{ type: "rich_text_section", elements: [{ type: "text", text: "Sub", style: { bold: true } }] }] },
    ]);
  });

  it("falls back to bold when an H1 contains a link", () => {
    const warnings: Warning[] = [];
    const blocks = headingToBlocks(headingOf("# [x](https://x.com)"), DEFAULT_OPTIONS, warnings);
    expect(blocks[0]?.type).toBe("rich_text");
    expect(warnings.some((w) => w.code === "HEADER_FALLBACK_BOLD")).toBe(true);
  });

  it("falls back to bold when an H1 exceeds 150 chars", () => {
    const warnings: Warning[] = [];
    const long = "# " + "a".repeat(151);
    const blocks = headingToBlocks(headingOf(long), DEFAULT_OPTIONS, warnings);
    expect(blocks[0]?.type).toBe("rich_text");
    expect(warnings.some((w) => w.code === "HEADER_TRUNCATED")).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/blocks/heading.test.ts`
Expected: FAIL — `Cannot find module './heading.js'`.

- [ ] **Step 3: Create `src/blocks/heading.ts`**

```ts
import type { Heading } from "mdast";
import { collectPlainText, phrasingToRich } from "../inline.js";
import type { Block, ResolvedOptions, Warning } from "../types.js";

export function headingToBlocks(node: Heading, opts: ResolvedOptions, warnings: Warning[]): Block[] {
  const text = collectPlainText(node.children);
  const useHeader = node.depth <= opts.headerLevel;
  const simple = node.children.every((c) => c.type === "text");

  if (useHeader && simple && text.length <= 150) {
    return [{ type: "header", text: { type: "plain_text", text, emoji: true } }];
  }

  if (useHeader && !simple) {
    warnings.push({ code: "HEADER_FALLBACK_BOLD", message: `Heading with inline formatting rendered as bold text: "${text.slice(0, 40)}".` });
  } else if (useHeader && text.length > 150) {
    warnings.push({ code: "HEADER_TRUNCATED", message: `Heading exceeds 150 chars; rendered as bold text instead of a header block.` });
  }

  return [
    { type: "rich_text", elements: [{ type: "rich_text_section", elements: phrasingToRich(node.children, { bold: true }, opts) }] },
  ];
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/blocks/heading.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/blocks/heading.ts src/blocks/heading.test.ts
git commit -m "feat: map headings to header block or bold rich_text"
```

---

### Task 7: List handler (nested, ordered, task lists)

**Files:**
- Create: `src/blocks/list.ts`
- Test: `src/blocks/list.test.ts`

**Interfaces:**
- Consumes: `phrasingToRich` (Task 5), `RichTextBlock`/`RtSection`/`RtList`/`RtInline`/`ResolvedOptions`/`Warning` (Task 2).
- Produces: `listToBlock(node: List, opts: ResolvedOptions, warnings: Warning[]): RichTextBlock`.

- [ ] **Step 1: Write the failing test `src/blocks/list.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import type { List } from "mdast";
import { parse } from "../parse.js";
import { listToBlock } from "./list.js";
import { DEFAULT_OPTIONS } from "../types.js";

function listOf(md: string): List {
  const node = parse(md).children[0];
  if (node?.type !== "list") throw new Error("expected list");
  return node;
}

describe("listToBlock", () => {
  it("serialises nesting as separate list elements with indent levels", () => {
    const block = listToBlock(listOf("- a\n- b\n  - b1\n- c\n"), DEFAULT_OPTIONS, []);
    const indents = block.elements.map((e) => (e.type === "rich_text_list" ? e.indent : -1));
    expect(indents).toEqual([0, 1, 0]);
    expect(block.elements[0]).toMatchObject({ style: "bullet", indent: 0 });
    expect(block.elements[1]).toMatchObject({ style: "bullet", indent: 1 });
  });

  it("maps ordered lists with offset for non-1 starts", () => {
    const block = listToBlock(listOf("3. third\n4. fourth\n"), DEFAULT_OPTIONS, []);
    expect(block.elements[0]).toMatchObject({ style: "ordered", indent: 0, offset: 2 });
  });

  it("prefixes task items with unicode boxes by default", () => {
    const block = listToBlock(listOf("- [x] done\n- [ ] todo\n"), DEFAULT_OPTIONS, []);
    const first = block.elements[0];
    if (first?.type !== "rich_text_list") throw new Error("expected list");
    expect(first.elements[0]?.elements[0]).toEqual({ type: "text", text: "☑ done" });
    expect(first.elements[1]?.elements[0]).toEqual({ type: "text", text: "☐ todo" });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/blocks/list.test.ts`
Expected: FAIL — `Cannot find module './list.js'`.

- [ ] **Step 3: Create `src/blocks/list.ts`**

```ts
import type { List, ListItem, PhrasingContent } from "mdast";
import { phrasingToRich } from "../inline.js";
import type { ResolvedOptions, RichTextBlock, RtBlockElement, RtInline, RtSection, Warning } from "../types.js";

function checkPrefix(checked: boolean, opts: ResolvedOptions): RtInline[] {
  if (opts.taskList === "emoji") {
    return [{ type: "emoji", name: checked ? "white_check_mark" : "white_large_square" }, { type: "text", text: " " }];
  }
  return [{ type: "text", text: checked ? "☑ " : "☐ " }];
}

function itemSection(item: ListItem, opts: ResolvedOptions, warnings: Warning[]): { section: RtSection; nested: List[] } {
  const inline: PhrasingContent[] = [];
  const nested: List[] = [];
  for (const child of item.children) {
    if (child.type === "list") nested.push(child);
    else if (child.type === "paragraph") inline.push(...child.children);
    else warnings.push({ code: "LIST_ITEM_FLATTENED", message: `Non-paragraph content in a list item was dropped.` });
  }
  const prefix = item.checked == null ? [] : checkPrefix(item.checked, opts);
  return { section: { type: "rich_text_section", elements: [...prefix, ...phrasingToRich(inline, {}, opts)] }, nested };
}

function walk(list: List, indent: number, out: RtBlockElement[], opts: ResolvedOptions, warnings: Warning[]): void {
  const style = list.ordered ? "ordered" : "bullet";
  let buffer: RtSection[] = [];
  const flush = (): void => {
    if (buffer.length === 0) return;
    const el = { type: "rich_text_list" as const, style, indent, elements: buffer };
    if (list.ordered && typeof list.start === "number" && list.start !== 1) {
      (el as { offset?: number }).offset = list.start - 1;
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/blocks/list.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/blocks/list.ts src/blocks/list.test.ts
git commit -m "feat: map markdown lists to rich_text_list (nested, ordered, tasks)"
```

---

### Task 8: Simple block handlers (blockquote, code, thematic break, image, paragraph)

**Files:**
- Create: `src/blocks/simple.ts`
- Test: `src/blocks/simple.test.ts`

**Interfaces:**
- Consumes: `phrasingToRich`/`collectPlainText` (Task 5), block types + `ResolvedOptions`/`Warning` (Task 2).
- Produces:
  - `blockquoteToBlock(node: Blockquote, opts, warnings): RichTextBlock`
  - `codeToBlock(node: Code): RichTextBlock`
  - `thematicBreakToBlock(): DividerBlock`
  - `imageToBlock(node: Image): ImageBlock`
  - `paragraphToBlocks(node: Paragraph, opts, warnings): Block[]` (splits out images)

- [ ] **Step 1: Write the failing test `src/blocks/simple.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import type { Blockquote, Code, Image, Paragraph } from "mdast";
import { parse } from "../parse.js";
import { blockquoteToBlock, codeToBlock, thematicBreakToBlock, imageToBlock, paragraphToBlocks } from "./simple.js";
import { DEFAULT_OPTIONS } from "../types.js";

const first = (md: string) => parse(md).children[0]!;

describe("simple block handlers", () => {
  it("maps blockquote to rich_text_quote", () => {
    const block = blockquoteToBlock(first("> hi") as Blockquote, DEFAULT_OPTIONS, []);
    expect(block.elements[0]).toEqual({ type: "rich_text_quote", elements: [{ type: "text", text: "hi" }] });
  });

  it("maps fenced code to rich_text_preformatted", () => {
    const block = codeToBlock(first("```\nx = 1\n```") as Code);
    expect(block.elements[0]).toEqual({ type: "rich_text_preformatted", elements: [{ type: "text", text: "x = 1" }] });
  });

  it("maps thematic break to divider", () => {
    expect(thematicBreakToBlock()).toEqual({ type: "divider" });
  });

  it("maps image to an image block", () => {
    const para = first("![cat](https://x.com/c.png)") as Paragraph;
    const img = para.children[0] as Image;
    expect(imageToBlock(img)).toEqual({ type: "image", image_url: "https://x.com/c.png", alt_text: "cat" });
  });

  it("splits a paragraph with an inline image into text + image blocks", () => {
    const para = first("before ![cat](https://x.com/c.png) after") as Paragraph;
    const blocks = paragraphToBlocks(para, DEFAULT_OPTIONS, []);
    expect(blocks.map((b) => b.type)).toEqual(["rich_text", "image", "rich_text"]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/blocks/simple.test.ts`
Expected: FAIL — `Cannot find module './simple.js'`.

- [ ] **Step 3: Create `src/blocks/simple.ts`**

```ts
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/blocks/simple.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add src/blocks/simple.ts src/blocks/simple.test.ts
git commit -m "feat: add blockquote, code, divider, image, paragraph handlers"
```

---

### Task 9: Table handler

**Files:**
- Create: `src/blocks/table.ts`
- Test: `src/blocks/table.test.ts`

**Interfaces:**
- Consumes: `phrasingToRich` (Task 5), `TableBlock`/`TableCell`/`ResolvedOptions`/`Warning` (Task 2).
- Produces: `tableToBlock(node: Table, opts: ResolvedOptions, warnings: Warning[]): TableBlock`.

- [ ] **Step 1: Write the failing test `src/blocks/table.test.ts`**

```ts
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
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/blocks/table.test.ts`
Expected: FAIL — `Cannot find module './table.js'`.

- [ ] **Step 3: Create `src/blocks/table.ts`**

```ts
import type { Table } from "mdast";
import { phrasingToRich } from "../inline.js";
import type { ResolvedOptions, TableBlock, TableCell, TableColumnSetting, Warning } from "../types.js";

const MAX_ROWS = 100;
const MAX_COLS = 20;

function align(a: Table["align"][number]): TableColumnSetting {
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

  const columns = node.align.length > 0 ? node.align : (rows[0]?.map(() => null) ?? []);
  return { type: "table", rows, column_settings: columns.map(align) };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/blocks/table.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add src/blocks/table.ts src/blocks/table.test.ts
git commit -m "feat: map gfm tables to native table block"
```

---

### Task 10: Directive handlers (buttons, context, fields, callout)

**Files:**
- Create: `src/blocks/directives.ts`
- Test: `src/blocks/directives.test.ts`

**Interfaces:**
- Consumes: `phrasingToRich` (Task 5), `phrasingToMrkdwn` (Task 5), block types + `ResolvedOptions`/`Warning` (Task 2).
- Produces: `directiveToBlocks(node: ContainerDirective | LeafDirective | TextDirective, opts, warnings): Block[]`.

> Directive node types come from `mdast-util-directive`, which `remark-directive` augments the `mdast` types with. Import them from `"mdast-util-directive"`. `node.attributes` is `Record<string, string | null | undefined>`.

- [ ] **Step 1: Write the failing test `src/blocks/directives.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import type { ContainerDirective } from "mdast-util-directive";
import { parse } from "../parse.js";
import { directiveToBlocks } from "./directives.js";
import { DEFAULT_OPTIONS } from "../types.js";

function directiveOf(md: string): ContainerDirective {
  const node = parse(md).children[0];
  if (node?.type !== "containerDirective") throw new Error("expected containerDirective");
  return node;
}

describe("directiveToBlocks", () => {
  it("maps buttons to an actions block", () => {
    const blocks = directiveToBlocks(directiveOf(":::buttons\n::button[Go]{url=https://x.com style=primary}\n:::\n"), DEFAULT_OPTIONS, []);
    expect(blocks).toEqual([
      { type: "actions", elements: [{ type: "button", text: { type: "plain_text", text: "Go", emoji: true }, url: "https://x.com", style: "primary" }] },
    ]);
  });

  it("maps context to a context block with mrkdwn", () => {
    const blocks = directiveOf(":::context\nsent by *bot*\n:::\n");
    const out = directiveToBlocks(blocks, DEFAULT_OPTIONS, []);
    expect(out).toEqual([{ type: "context", elements: [{ type: "mrkdwn", text: "sent by *bot*" }] }]);
  });

  it("maps fields list items to section fields", () => {
    const out = directiveToBlocks(directiveOf(":::fields\n- 상태: ok\n- 담당: me\n:::\n"), DEFAULT_OPTIONS, []);
    expect(out).toEqual([{ type: "section", fields: [{ type: "mrkdwn", text: "상태: ok" }, { type: "mrkdwn", text: "담당: me" }] }]);
  });

  it("maps callout to a quote with a level emoji", () => {
    const out = directiveToBlocks(directiveOf(":::callout{level=warning}\nbe careful\n:::\n"), DEFAULT_OPTIONS, []);
    expect(out[0]).toEqual({
      type: "rich_text",
      elements: [{ type: "rich_text_quote", elements: [{ type: "text", text: "⚠️ " }, { type: "text", text: "be careful" }] }],
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/blocks/directives.test.ts`
Expected: FAIL — `Cannot find module './directives.js'`.

- [ ] **Step 3: Create `src/blocks/directives.ts`**

```ts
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
    if ((child.type === "leafDirective" || child.type === "textDirective") && child.name === "button") {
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

function context(node: ContainerDirective): Block[] {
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
  node.children.forEach((child, i) => {
    if (child.type === "paragraph") {
      if (i > 0) inline.push({ type: "text", text: "\n" });
      inline.push(...phrasingToRich(child.children, {}, opts));
    }
  });
  return [{ type: "rich_text", elements: [{ type: "rich_text_quote", elements: inline }] }];
}

export function directiveToBlocks(node: Directive, opts: ResolvedOptions, warnings: Warning[]): Block[] {
  if (node.type !== "containerDirective") return [];
  switch (node.name) {
    case "buttons": return buttons(node, warnings);
    case "context": return context(node);
    case "fields": return fields(node, warnings);
    case "callout": return callout(node, opts);
    default:
      warnings.push({ code: "UNKNOWN_DIRECTIVE", message: `Unknown directive ":::${node.name}" ignored.` });
      return [];
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/blocks/directives.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/blocks/directives.ts src/blocks/directives.test.ts
git commit -m "feat: add buttons, context, fields, callout directives"
```

---

### Task 11: rich_text engine (dispatcher)

**Files:**
- Create: `src/engines/richText.ts`
- Test: `src/engines/richText.test.ts`

**Interfaces:**
- Consumes: all Task 6–10 handlers, `parse` (Task 3), `Block`/`ResolvedOptions`/`Warning` (Task 2).
- Produces: `richTextEngine(tree: Root, opts: ResolvedOptions, warnings: Warning[]): Block[]`.

- [ ] **Step 1: Write the failing test `src/engines/richText.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { parse } from "../parse.js";
import { richTextEngine } from "./richText.js";
import { DEFAULT_OPTIONS } from "../types.js";

describe("richTextEngine", () => {
  it("dispatches each top-level node to the right block", () => {
    const md = "# Title\n\npara\n\n- a\n\n> q\n\n---\n";
    const blocks = richTextEngine(parse(md), DEFAULT_OPTIONS, []);
    expect(blocks.map((b) => b.type)).toEqual(["header", "rich_text", "rich_text", "rich_text", "divider"]);
  });

  it("skips the frontmatter yaml node", () => {
    const blocks = richTextEngine(parse("---\nengine: rich_text\n---\n\nhi\n"), DEFAULT_OPTIONS, []);
    expect(blocks.map((b) => b.type)).toEqual(["rich_text"]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/engines/richText.test.ts`
Expected: FAIL — `Cannot find module './richText.js'`.

- [ ] **Step 3: Create `src/engines/richText.ts`**

```ts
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/engines/richText.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add src/engines/richText.ts src/engines/richText.test.ts
git commit -m "feat: add rich_text engine dispatcher"
```

---

### Task 12: Limits post-processing

**Files:**
- Create: `src/limits.ts`
- Test: `src/limits.test.ts`

**Interfaces:**
- Consumes: `Block`/`Warning` (Task 2).
- Produces: `applyLimits(blocks: Block[], warnings: Warning[]): Block[]`.

- [ ] **Step 1: Write the failing test `src/limits.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { applyLimits } from "./limits.js";
import type { Block, Warning } from "./types.js";

describe("applyLimits", () => {
  it("warns when over 50 blocks", () => {
    const blocks: Block[] = Array.from({ length: 51 }, () => ({ type: "divider" }));
    const warnings: Warning[] = [];
    applyLimits(blocks, warnings);
    expect(warnings.some((w) => w.code === "BLOCK_LIMIT_EXCEEDED")).toBe(true);
  });

  it("passes through when within limits", () => {
    const blocks: Block[] = [{ type: "divider" }];
    const warnings: Warning[] = [];
    expect(applyLimits(blocks, warnings)).toEqual(blocks);
    expect(warnings).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/limits.test.ts`
Expected: FAIL — `Cannot find module './limits.js'`.

- [ ] **Step 3: Create `src/limits.ts`**

```ts
import type { Block, Warning } from "./types.js";

const MAX_BLOCKS = 50;

export function applyLimits(blocks: Block[], warnings: Warning[]): Block[] {
  if (blocks.length > MAX_BLOCKS) {
    warnings.push({
      code: "BLOCK_LIMIT_EXCEEDED",
      message: `Output has ${blocks.length} blocks; Slack messages allow ${MAX_BLOCKS}. Split into multiple messages.`,
    });
  }
  return blocks;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/limits.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add src/limits.ts src/limits.test.ts
git commit -m "feat: warn when output exceeds the 50-block message limit"
```

---

### Task 13: markdown engine

**Files:**
- Create: `src/engines/markdown.ts`
- Test: `src/engines/markdown.test.ts`

**Interfaces:**
- Consumes: `imageToBlock` (Task 8), `directiveToBlocks` (Task 10), `Block`/`MarkdownBlock`/`ResolvedOptions`/`Warning` (Task 2).
- Produces: `markdownEngine(tree: Root, opts: ResolvedOptions, warnings: Warning[]): Block[]`.

> Strategy: accumulate consecutive passthrough nodes, serialise them to Markdown with `remark-stringify` (+gfm), and emit a `markdown` block. When a node is a lone-image paragraph or a directive, flush the accumulated markdown, then emit an `image` block / the directive's blocks. Enforce the 12,000-char cumulative limit by warning + splitting oversized chunks on blank lines.

- [ ] **Step 1: Write the failing test `src/engines/markdown.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { parse } from "../parse.js";
import { markdownEngine } from "./markdown.js";
import { DEFAULT_OPTIONS } from "../types.js";

describe("markdownEngine", () => {
  it("passes prose through a markdown block", () => {
    const blocks = markdownEngine(parse("# Hi\n\n**bold** and a list:\n\n- a\n- b\n"), DEFAULT_OPTIONS, []);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]?.type).toBe("markdown");
    expect((blocks[0] as { text: string }).text).toContain("# Hi");
    expect((blocks[0] as { text: string }).text).toContain("- a");
  });

  it("intercepts a lone image paragraph into an image block", () => {
    const blocks = markdownEngine(parse("text\n\n![cat](https://x.com/c.png)\n\nmore\n"), DEFAULT_OPTIONS, []);
    expect(blocks.map((b) => b.type)).toEqual(["markdown", "image", "markdown"]);
  });

  it("intercepts directives", () => {
    const blocks = markdownEngine(parse("hi\n\n:::buttons\n::button[Go]{url=https://x.com}\n:::\n"), DEFAULT_OPTIONS, []);
    expect(blocks.map((b) => b.type)).toEqual(["markdown", "actions"]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/engines/markdown.test.ts`
Expected: FAIL — `Cannot find module './markdown.js'`.

- [ ] **Step 3: Create `src/engines/markdown.ts`**

```ts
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/engines/markdown.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/engines/markdown.ts src/engines/markdown.test.ts
git commit -m "feat: add markdown engine with image/directive interception"
```

---

### Task 14: Public API + fixture snapshots

**Files:**
- Modify: `src/index.ts` (replace placeholder)
- Test: `src/index.test.ts`, `src/fixtures.test.ts`
- Create: `test/fixtures/release-notes/input.md`

**Interfaces:**
- Consumes: `parse` (Task 3), `resolveOptions` (Task 4), `richTextEngine` (Task 11), `markdownEngine` (Task 13), `applyLimits` (Task 12).
- Produces: `slackmd(md: string, options?: SlackmdOptions): SlackmdResult` and re-exports of public types.

- [ ] **Step 1: Write the failing test `src/index.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { slackmd } from "./index.js";

describe("slackmd", () => {
  it("defaults to the rich_text engine", () => {
    const { blocks } = slackmd("# Hi");
    expect(blocks[0]).toEqual({ type: "header", text: { type: "plain_text", text: "Hi", emoji: true } });
  });

  it("honours the markdown engine option", () => {
    const { blocks } = slackmd("# Hi\n\ntext", { engine: "markdown" });
    expect(blocks[0]?.type).toBe("markdown");
  });

  it("reads engine from frontmatter", () => {
    const { blocks } = slackmd("---\nengine: markdown\n---\n\ntext");
    expect(blocks[0]?.type).toBe("markdown");
  });

  it("returns warnings array", () => {
    const { warnings } = slackmd("# " + "a".repeat(200));
    expect(warnings.some((w) => w.code === "HEADER_TRUNCATED")).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/index.test.ts`
Expected: FAIL — `slackmd` is not exported.

- [ ] **Step 3: Replace `src/index.ts`**

```ts
import { parse } from "./parse.js";
import { resolveOptions } from "./options.js";
import { richTextEngine } from "./engines/richText.js";
import { markdownEngine } from "./engines/markdown.js";
import { applyLimits } from "./limits.js";
import type { SlackmdOptions, SlackmdResult, Warning } from "./types.js";

export function slackmd(md: string, options: SlackmdOptions = {}): SlackmdResult {
  const tree = parse(md);
  const { options: opts, warnings: optionWarnings } = resolveOptions(tree, options);
  const warnings: Warning[] = [...optionWarnings];
  const engine = opts.engine === "markdown" ? markdownEngine : richTextEngine;
  const blocks = applyLimits(engine(tree, opts, warnings), warnings);
  return { blocks, warnings };
}

export type {
  Block, SlackmdOptions, SlackmdResult, Warning, Engine, TaskListStyle,
} from "./types.js";
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/index.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Create fixture `test/fixtures/release-notes/input.md`**

```markdown
# 릴리스 노트 v2.0

**중요**: 이번 릴리스는 _주요_ 변경을 포함합니다. 자세한 건 `CHANGELOG`를 확인하세요.

## 새 기능

- 빠른 검색 :mag:
- 다크 모드
  - 자동 전환
  - 수동 토글
- [문서](https://example.com)를 업데이트했습니다

### 체크리스트

- [x] 디자인 완료
- [ ] QA 통과

> 베타 기간 동안 피드백을 환영합니다.

---

| 환경 | 상태 |
| --- | --- |
| prod | 정상 |
| dev | 점검중 |

![릴리스 배너](https://placehold.co/600x160.png)
```

- [ ] **Step 6: Write the snapshot test `src/fixtures.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { slackmd } from "./index.js";

const dir = join(process.cwd(), "test", "fixtures");

describe("fixtures", () => {
  for (const name of readdirSync(dir)) {
    it(`rich_text: ${name}`, () => {
      const md = readFileSync(join(dir, name, "input.md"), "utf8");
      expect(slackmd(md, { engine: "rich_text" })).toMatchSnapshot();
    });
    it(`markdown: ${name}`, () => {
      const md = readFileSync(join(dir, name, "input.md"), "utf8");
      expect(slackmd(md, { engine: "markdown" })).toMatchSnapshot();
    });
  }
});
```

- [ ] **Step 7: Generate and review snapshots**

Run: `npx vitest run src/fixtures.test.ts`
Expected: PASS; creates `src/__snapshots__/fixtures.test.ts.snap`. Open the snapshot and sanity-check: header block for H1/H2, bold rich_text for H3, nested list indents 0/1/0, `☑`/`☐` task prefixes, table block with `column_settings`, image block last.

- [ ] **Step 8: Commit**

```bash
git add src/index.ts src/index.test.ts src/fixtures.test.ts test/fixtures src/__snapshots__
git commit -m "feat: public slackmd() API with fixture snapshots"
```

---

### Task 15: CLI

**Files:**
- Create: `src/cli.ts`
- Test: `src/cli.test.ts`

**Interfaces:**
- Consumes: `slackmd` (Task 14).
- Produces: a `runCli(argv: string[], stdin: string): Promise<{ stdout: string; exitCode: number }>` core (pure, testable) plus a thin executable wrapper.

> Keep argument parsing and I/O in `runCli` so it is unit-testable without spawning a process. The shebang line makes the built `dist/cli.js` directly executable.

- [ ] **Step 1: Write the failing test `src/cli.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { runCli } from "./cli.js";

describe("runCli", () => {
  it("reads stdin and wraps in a message envelope by default", async () => {
    const { stdout, exitCode } = await runCli([], "# Hi");
    const parsed = JSON.parse(stdout);
    expect(exitCode).toBe(0);
    expect(parsed.blocks[0].type).toBe("header");
  });

  it("emits a bare blocks array with --wrap blocks", async () => {
    const { stdout } = await runCli(["--wrap", "blocks"], "# Hi");
    expect(Array.isArray(JSON.parse(stdout))).toBe(true);
  });

  it("respects --engine markdown", async () => {
    const { stdout } = await runCli(["--engine", "markdown"], "# Hi\n\ntext");
    expect(JSON.parse(stdout).blocks[0].type).toBe("markdown");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/cli.test.ts`
Expected: FAIL — `Cannot find module './cli.js'`.

- [ ] **Step 3: Create `src/cli.ts`**

```ts
#!/usr/bin/env node
import { Command } from "commander";
import { readFileSync } from "node:fs";
import { slackmd } from "./index.js";
import type { Engine, TaskListStyle } from "./types.js";

interface CliOptions {
  engine?: Engine;
  headerLevel?: string;
  taskList?: TaskListStyle;
  wrap: "message" | "blocks";
  out?: string;
  pretty?: boolean;
  minify?: boolean;
}

export async function runCli(argv: string[], stdin: string): Promise<{ stdout: string; exitCode: number }> {
  const program = new Command();
  program
    .name("slackmd")
    .argument("[input]", "markdown file; reads stdin if omitted")
    .option("-o, --out <file>", "write output to a file instead of stdout")
    .option("-e, --engine <engine>", "rich_text | markdown")
    .option("--header-level <n>", "header block boundary level")
    .option("--task-list <style>", "unicode | emoji")
    .option("--wrap <mode>", "message | blocks", "message")
    .option("--pretty", "pretty-print JSON")
    .option("--minify", "minify JSON")
    .exitOverride();

  let input: string | undefined;
  program.action((arg: string | undefined) => { input = arg; });
  await program.parseAsync(argv, { from: "user" });
  const opts = program.opts<CliOptions>();

  const md = input ? readFileSync(input, "utf8") : stdin;
  const { blocks } = slackmd(md, {
    ...(opts.engine ? { engine: opts.engine } : {}),
    ...(opts.headerLevel ? { headerLevel: Number(opts.headerLevel) } : {}),
    ...(opts.taskList ? { taskList: opts.taskList } : {}),
  });

  const payload = opts.wrap === "blocks" ? blocks : { blocks };
  const indent = opts.minify ? 0 : 2;
  const stdout = JSON.stringify(payload, null, indent);

  if (opts.out) {
    const { writeFileSync } = await import("node:fs");
    writeFileSync(opts.out, stdout);
    return { stdout: "", exitCode: 0 };
  }
  return { stdout, exitCode: 0 };
}

// Executable entry: only runs when invoked as a binary, not when imported.
const invokedDirectly = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/^.*[/\\]/, ""));
if (invokedDirectly) {
  const readStdin = async (): Promise<string> => {
    if (process.stdin.isTTY) return "";
    const chunks: Buffer[] = [];
    for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
    return Buffer.concat(chunks).toString("utf8");
  };
  readStdin()
    .then((stdin) => runCli(process.argv.slice(2), stdin))
    .then(({ stdout, exitCode }) => {
      if (stdout) process.stdout.write(stdout + "\n");
      process.exitCode = exitCode;
    })
    .catch((err: unknown) => {
      process.stderr.write(`slackmd: ${err instanceof Error ? err.message : String(err)}\n`);
      process.exitCode = 1;
    });
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/cli.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Verify the full suite, typecheck, and build**

Run: `npm test && npm run typecheck && npm run build`
Expected: all tests pass; typecheck clean; `dist/` contains `index.js`, `index.cjs`, `cli.js`, `*.d.ts`.

- [ ] **Step 6: Verify the built CLI end-to-end**

Run: `echo "# Hi\n\n- a\n- b" | node dist/cli.js`
Expected: prints `{ "blocks": [ ... ] }` with a header block and a rich_text list.

- [ ] **Step 7: Commit**

```bash
git add src/cli.ts src/cli.test.ts
git commit -m "feat: add slackmd CLI (stdin/file, engine, wrap)"
```

---

### Task 16: Open-source README + license

**Files:**
- Modify: `README.md` (expand to full OSS quality)
- Create: `LICENSE`

**Interfaces:**
- Consumes: the final public API + CLI from Tasks 14–15.
- Produces: documentation only.

- [ ] **Step 1: Expand `README.md`**

Write a rich README with these sections (use the real, shipped API/flags as the source of truth — verify each example against the built CLI and exported `slackmd`):
- Title + one-line tagline + the "inspired by emailmd" paragraph (keep the existing acknowledgement).
- Badges placeholder (npm version, license, CI) — use shields.io URLs for `@heumsi/slackmd`.
- **Why slackmd** (the value over a bare `markdown` block).
- **Install** (`npm i @heumsi/slackmd`) and **Quick start** (library + CLI, copy-paste runnable).
- **Full mapping table** (every row from the design spec §4, both engines).
- **Heading strategy** note (H1–H2 header, H3+ bold; `headerLevel`).
- **Rendering engines** (`rich_text` default vs `markdown`, with the AI-app caveat for the markdown block).
- **Directives reference** — one subsection each for `buttons`, `context`, `fields`, `callout`, each with a Markdown input snippet and the resulting block type.
- **Frontmatter** options table (`engine`, `headerLevel`, `taskList`).
- **CLI reference** (all flags from Task 15).
- **Limits & warnings** table (warning codes from the spec §8 + handlers) so users can interpret `warnings`.
- **Roadmap** (spec §14) and **Contributing** (clone, `npm install`, `npm test`) and **License: MIT**.

- [ ] **Step 2: Create `LICENSE`**

Standard MIT license text, copyright holder `heumsi`, year `2026`.

- [ ] **Step 3: Verify README examples actually run**

Run: `npm run build` then copy each CLI example from the README and execute it; run the library example with `node --input-type=module`.
Expected: every documented example produces the described output. Fix any drift between docs and behaviour.

- [ ] **Step 4: Commit**

```bash
git add README.md LICENSE
git commit -m "docs: write full open-source README and add MIT license"
```

---

## Self-Review

**Spec coverage:**
- §3 engines → Tasks 11 (rich_text), 13 (markdown), 14 (selection). ✓
- §4 mapping rows → paragraph/bold/italic/strike/code/link/emoji (Task 5), lists incl nested/ordered/task (Task 7), blockquote/code/divider/image (Task 8), headings (Task 6), table (Task 9), HTML strip (Task 11). ✓
- §5 heading strategy → Task 6 (H1–H2 header, H3+ bold, 150-char + inline-format fallback). ✓
- §6 directives (buttons/context/fields/callout) → Task 10. ✓
- §7 frontmatter + precedence → Task 4. ✓
- §8 limits → Task 9 (table), Task 12 (50-block), Task 13 (12k markdown), Task 6 (150-char header). ✓
- §9 API + CLI → Tasks 14, 15. ✓
- §10 architecture (file layout) → matches Tasks 3–15. ✓
- §11 stack → Task 1. ✓
- §12 testing (snapshots + units) → Task 14 + per-task unit tests. ✓

**Placeholder scan:** No "TBD"/"handle edge cases"/"similar to" — every code step has real code. README task (16) intentionally describes section content rather than pasting a 300-line file; its steps require verifying examples against shipped behaviour. ✓

**Type consistency:** `slackmd`, `resolveOptions`, `richTextEngine`, `markdownEngine`, `applyLimits`, `phrasingToRich(nodes, style, opts)`, `phrasingToMrkdwn(nodes)`, `headingToBlocks`, `listToBlock`, `blockquoteToBlock`, `codeToBlock`, `thematicBreakToBlock`, `imageToBlock`, `paragraphToBlocks`, `tableToBlock`, `directiveToBlocks` — names and signatures match across producer/consumer Interfaces blocks. `Block`, `RtInline`, `RtSection`, `ResolvedOptions`, `Warning` are defined once in Task 2 and imported everywhere. ✓
