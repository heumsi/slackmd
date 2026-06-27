# slackmd

> Write Markdown, get Slack Block Kit.

[![npm version](https://img.shields.io/npm/v/@heumsi/slackmd)](https://www.npmjs.com/package/@heumsi/slackmd)
[![license](https://img.shields.io/npm/l/@heumsi/slackmd)](LICENSE)
[![made for Slack Block Kit](https://img.shields.io/badge/made%20for-Slack%20Block%20Kit-4A154B)](https://docs.slack.dev/block-kit/)

`slackmd` converts Markdown into [Slack Block Kit](https://docs.slack.dev/block-kit/) JSON that you can drop straight into `chat.postMessage`'s `blocks` field.

It is **inspired by [emailmd](https://www.emailmd.dev)** — if emailmd turns Markdown into email-safe HTML, slackmd turns Markdown into Slack-safe Block Kit. Same idea, different target: write in a format you already know, get clean output for a fussy rendering surface. If you've used emailmd, slackmd should feel immediately familiar.

---

## Why slackmd?

Slack now has a native `markdown` block, so why a tool?

| Feature | Raw `markdown` block | slackmd |
|---|---|---|
| Images | Degrades to link text | Proper `image` blocks |
| Headings | Treated as `# Heading` text | `header` blocks |
| Buttons, footers | Not possible | `actions`, `context` blocks via directives |
| Tables | Flattened text | Native `table` blocks |
| Reviewable output | Opaque string | Diffable, testable JSON |
| Warnings | None | `warnings[]` array surfacing limits + issues |

The `markdown` engine is available for cases where you want it, but `rich_text` (the default) gives you structured Block Kit with broad compatibility across all bot types.

---

## Install

```bash
npm install @heumsi/slackmd
```

**Requirements:** Node.js ≥ 20, ESM project (the package is pure ESM).

---

## Quick start

### Library

```ts
import { slackmd } from "@heumsi/slackmd";

const md = `
# Deployment complete

The service is now running in **us-east-1**.

- Version: 2.3.1
- Duration: 45s
`;

const { blocks, warnings } = slackmd(md);
// Pass blocks directly to Slack:
await client.chat.postMessage({ channel: "#deploys", blocks });
```

`slackmd` is a pure function — it never throws. Problems surface as `warnings`:

```ts
const { blocks, warnings } = slackmd(md, { engine: "rich_text" });

for (const w of warnings) {
  console.warn(`[${w.code}] ${w.message}${w.line ? ` (line ${w.line})` : ""}`);
}
```

### CLI

```bash
# From a file (pretty-printed JSON, wrapped in { "blocks": [...] })
slackmd notes.md

# From stdin
cat release-notes.md | slackmd

# Write to a file
slackmd notes.md -o payload.json

# Bare array (for Slack API `blocks` field directly)
cat notes.md | slackmd --wrap blocks

# Compact JSON
cat notes.md | slackmd --minify

# Use the markdown engine
cat notes.md | slackmd --engine markdown
```

---

## Worked example

**Input (Markdown):**

```markdown
---
engine: rich_text
---

# Incident: DB Latency Spike

:::callout{level=warning}
Elevated latency detected on `db-primary`. Reads degraded, writes unaffected.
:::

## Timeline

- **14:02** — alert fired
- **14:08** — root cause identified (slow query, no index)
- **14:23** — hotfix deployed, latency normal

:::buttons
::button[View Runbook]{url=https://wiki.example.com/runbook style=primary}
::button[View Metrics]{url=https://metrics.example.com}
:::

:::context
Reported by PagerDuty · auto-posted by slackmd
:::
```

**Output (abbreviated Block Kit):**

```json
{
  "blocks": [
    { "type": "header", "text": { "type": "plain_text", "text": "Incident: DB Latency Spike", "emoji": true } },
    { "type": "rich_text", "elements": [{ "type": "rich_text_quote", "elements": [{ "type": "text", "text": "⚠️ " }, { "type": "text", "text": "Elevated latency detected on " }, { "type": "text", "text": "db-primary", "style": { "code": true } }, { "type": "text", "text": ". Reads degraded, writes unaffected." }] }] },
    { "type": "header", "text": { "type": "plain_text", "text": "Timeline", "emoji": true } },
    { "type": "rich_text", "elements": [{ "type": "rich_text_list", "style": "bullet", "indent": 0, "elements": ["..."] }] },
    { "type": "actions", "elements": [{ "type": "button", "text": { "type": "plain_text", "text": "View Runbook", "emoji": true }, "url": "https://wiki.example.com/runbook", "style": "primary" }, { "type": "button", "text": { "type": "plain_text", "text": "View Metrics", "emoji": true }, "url": "https://metrics.example.com" }] },
    { "type": "context", "elements": [{ "type": "mrkdwn", "text": "Reported by PagerDuty · auto-posted by slackmd" }] }
  ]
}
```

---

## Mapping reference

slackmd targets the **message surface** (`chat.postMessage`) and emits only message-safe blocks.

| Markdown | Block Kit output |
|---|---|
| `# H1`, `## H2` | `header` block (plain_text, up to 150 chars) |
| `### H3` … `###### H6` | bold `rich_text_section` |
| Paragraph, **bold**, _italic_, ~~strike~~, `` `code` ``, links | `rich_text` block |
| `:emoji_name:` | `emoji` element inside `rich_text` |
| `- item`, `* item` | `rich_text_list` (bullet) |
| `1. item` | `rich_text_list` (ordered) |
| `  - nested` | `rich_text_list` with `indent` |
| `- [ ] task`, `- [x] done` | `rich_text_list` with ☐/☑ (unicode) or emoji |
| `> blockquote` | `rich_text_quote` |
| ` ```lang … ``` ` | `rich_text_preformatted` |
| `---` | `divider` block |
| `![alt](url)` | `image` block |
| GFM table | `table` block (column alignment preserved) |
| Raw HTML | Stripped + `HTML_STRIPPED` warning |
| `:::buttons`, `:::context`, `:::fields`, `:::callout` | See [Directives](#directives) |

---

## Heading strategy

By default (`headerLevel: 2`), headings at level ≤ 2 become `header` blocks; H3 and deeper become bold `rich_text_section` elements.

```
# H1   → header block
## H2  → header block
### H3 → bold rich_text  (no header block in Slack below H2)
```

Change the cutoff with `headerLevel`:

```ts
// Treat H1–H3 as header blocks
slackmd(md, { headerLevel: 3 });
```

```bash
slackmd notes.md --header-level 3
```

If a heading exceeds 150 characters or contains inline formatting (bold, italic, links, etc.), it falls back to a bold `rich_text` block — all text is preserved, nothing is cut. See `HEADER_TRUNCATED` and `HEADER_FALLBACK_BOLD` in [Warnings](#warnings).

---

## Rendering engines

### `rich_text` (default)

Parses Markdown and emits fully structured Block Kit. Images become `image` blocks, tables become `table` blocks, headings become `header` blocks. Recommended for all standard bots.

```ts
slackmd(md, { engine: "rich_text" });
```

### `markdown`

Passes prose through Slack's native `markdown` block (a single string of Slack-flavored markdown), intercepting images (→ `image` blocks) and directives.

```ts
slackmd(md, { engine: "markdown" });
```

> **Caveat:** Slack's documentation associates the `markdown` block with AI-feature apps. Its availability for plain bot tokens is not guaranteed. Use `rich_text` when in doubt.

---

## Directives

Slack-native components that Markdown has no syntax for, expressed with [remark-directive](https://github.com/remarkjs/remark-directive) syntax. Directives work in both engines.

### `buttons` → `actions` block

```markdown
:::buttons
::button[View docs]{url=https://example.com style=primary}
::button[Cancel]{style=danger}
::button[Learn more]{url=https://example.com/learn value=learn}
:::
```

Produces an `actions` block with `button` elements. Each `::button` supports:
- `url` — link opened when clicked
- `style` — `primary` (green) or `danger` (red); omit for default
- `value` — payload sent to your action handler

### `context` → `context` block

```markdown
:::context
Posted by **DeployBot** · Region: us-east-1
:::
```

Produces a `context` block with mrkdwn content — ideal for small footers, captions, and metadata.

### `fields` → `section` with 2-column fields

```markdown
:::fields
- Status: Active
- Region: us-east-1
- Owner: alice
:::
```

Produces a `section` block with a `fields` array rendered in a 2-column grid. Empty fields list produces no block and an `EMPTY_FIELDS` warning.

### `callout` → `rich_text_quote` with leading emoji

```markdown
:::callout{level=info}
This is an informational note.
:::

:::callout{level=warning}
Avoid deploying during peak hours.
:::

:::callout{level=error}
The service is down.
:::

:::callout{level=success}
Deployment complete.
:::

:::callout{level=note}
See the runbook for details.
:::
```

| Level | Emoji | Use for |
|---|---|---|
| `info` | ℹ️ | Informational messages |
| `warning` | ⚠️ | Caution / potential issue |
| `error` | ⛔ | Errors / failures |
| `success` | ✅ | Confirmations |
| `note` | 📝 | Notes / reminders |

> Slack's `alert` block is modal-only. Callouts render as `rich_text_quote` blocks so they display in messages.

---

## Frontmatter options

Add a YAML frontmatter block at the top of a Markdown file to set defaults for that document:

```markdown
---
engine: rich_text
headerLevel: 2
taskList: unicode
---

# My document
```

**Precedence:** caller option > frontmatter > built-in default.

| Key | Type | Default | Description |
|---|---|---|---|
| `engine` | `rich_text` \| `markdown` | `rich_text` | Rendering engine |
| `headerLevel` | number (1–6) | `2` | Max heading level that emits a `header` block |
| `taskList` | `unicode` \| `emoji` | `unicode` | Task checkbox style: ☐/☑ or emoji |

Unknown frontmatter keys produce an `UNKNOWN_FRONTMATTER_KEY` warning. Invalid values produce `INVALID_FRONTMATTER_VALUE`.

---

## CLI reference

```
slackmd [input] [options]
```

| Flag | Default | Description |
|---|---|---|
| `[input]` | stdin | Markdown file path; reads stdin if omitted |
| `-o, --out <file>` | stdout | Write output to a file |
| `-e, --engine <engine>` | `rich_text` | `rich_text` or `markdown` |
| `--header-level <n>` | `2` | Max heading level for `header` blocks |
| `--task-list <style>` | `unicode` | `unicode` or `emoji` task checkboxes |
| `--wrap <mode>` | `message` | `message` → `{ "blocks": [...] }`; `blocks` → bare array |
| `--minify` | false | Compact JSON (default is 2-space pretty-printed) |

### Examples

```bash
# Convert a file, write to stdout
slackmd release.md

# Pipe from stdin, wrap as bare array
cat release.md | slackmd --wrap blocks

# Compact output, ready to pipe into another tool
slackmd release.md --minify

# Use the markdown engine, write to a file
slackmd release.md --engine markdown -o payload.json

# H1–H3 become header blocks, task items use emoji
slackmd notes.md --header-level 3 --task-list emoji

# Combine: bare array, compact, markdown engine
cat notes.md | slackmd --wrap blocks --minify --engine markdown
```

---

## Warnings

`slackmd` never throws. Anything that can't be represented exactly in Block Kit is handled gracefully and surfaced in `warnings`:

```ts
const { blocks, warnings } = slackmd(md);
// warnings: Array<{ code: string; message: string; line?: number }>
```

| Code | Meaning |
|---|---|
| `HEADER_TRUNCATED` | Heading exceeded 150 chars; rendered as bold rich_text instead of a header block (no text lost) |
| `HEADER_FALLBACK_BOLD` | Heading with inline formatting fell back to bold `rich_text` |
| `QUOTE_FLATTENED` | Blockquote content was flattened to plain text |
| `LIST_ITEM_FLATTENED` | List item content was flattened |
| `TABLE_ROWS_TRUNCATED` | Table had more rows than Slack's limit |
| `TABLE_COLS_TRUNCATED` | Table had more columns than Slack's limit |
| `HTML_STRIPPED` | Raw HTML was removed from output |
| `BLOCK_LIMIT_EXCEEDED` | More than 50 blocks (Slack's per-message limit); blocks are returned unchanged — split them across multiple messages |
| `MARKDOWN_BLOCK_CHAR_LIMIT` | `markdown` engine content exceeded 12,000 chars |
| `EMPTY_BUTTONS` | `:::buttons` had no `::button` items; block skipped |
| `EMPTY_FIELDS` | `:::fields` had no items; block skipped |
| `UNKNOWN_DIRECTIVE` | Unrecognized `:::directive` name |
| `UNKNOWN_FRONTMATTER_KEY` | Unrecognized key in YAML frontmatter |
| `INVALID_FRONTMATTER_VALUE` | Known frontmatter key has an invalid value |
| `FRONTMATTER_PARSE_ERROR` | YAML frontmatter could not be parsed |

---

## Limits

| Limit | Value | Warning |
|---|---|---|
| Blocks per message | 50 | `BLOCK_LIMIT_EXCEEDED` |
| Header block text | 150 chars (falls back to bold rich_text; no text lost) | `HEADER_TRUNCATED` |
| `markdown` block content | 12,000 chars | `MARKDOWN_BLOCK_CHAR_LIMIT` |

These are Slack platform limits, not slackmd restrictions.

---

## API reference

### `slackmd(md, options?)`

```ts
import { slackmd } from "@heumsi/slackmd";
import type { SlackmdOptions, SlackmdResult, Block, Warning } from "@heumsi/slackmd";

function slackmd(md: string, options?: SlackmdOptions): SlackmdResult;
```

**`SlackmdOptions`**

```ts
interface SlackmdOptions {
  engine?: "rich_text" | "markdown"; // default: "rich_text"
  headerLevel?: number;              // default: 2
  taskList?: "unicode" | "emoji";    // default: "unicode"
}
```

**`SlackmdResult`**

```ts
interface SlackmdResult {
  blocks: Block[];     // ready for chat.postMessage({ channel, blocks })
  warnings: Warning[]; // never throws — problems go here
}

interface Warning {
  code: string;
  message: string;
  line?: number;
}
```

**Re-exported types:** `Block`, `SlackmdOptions`, `SlackmdResult`, `Warning`, `Engine`, `TaskListStyle`.

---

## Roadmap

- **Card / carousel directives** — native Slack card components when the API supports them
- **Mention ID resolution** — `@username` → `<@U123>` with a user-lookup callback
- **Attachment-color callouts** — colored sidebar via `attachments` for legacy surfaces
- **50-block auto-split** — automatic message chunking when content exceeds the block limit

---

## Contributing

```bash
git clone https://github.com/heumsi/slackmd.git
cd slackmd
npm install
npm test        # run tests with vitest
npm run build   # compile to dist/
```

Pull requests are welcome. Please include tests for new behavior.

---

## Acknowledgements

Conceptually modeled on [emailmd](https://www.emailmd.dev) — "Markdown in, render-target-safe markup out." If you've used emailmd, slackmd should feel immediately familiar.

---

## License

MIT © heumsi 2026 — see [LICENSE](LICENSE).
