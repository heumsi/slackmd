# slackmd

> Write Markdown, get Slack Block Kit.

`slackmd` converts Markdown into [Slack Block Kit](https://docs.slack.dev/block-kit/) JSON that you can drop straight into `chat.postMessage`'s `blocks`.

It is **inspired by [emailmd](https://www.emailmd.dev)** — if emailmd turns Markdown into email-safe HTML, slackmd turns Markdown into Slack-safe Block Kit. Same idea, different target: write in a format you already know, get clean output for a fussy rendering surface.

> **Status:** design approved, implementation in progress. See [the design doc](docs/superpowers/specs/2026-06-27-slackmd-design.md) for the full spec.

## Why not just send Markdown?

Slack now has a native `markdown` block, so why a tool? Because slackmd does the things that block can't:

- **Real images** — the `markdown` block degrades images to link text; slackmd emits proper `image` blocks.
- **Visual hierarchy** — headings become `header` blocks.
- **Slack-native components** — buttons, footers, and more via directives.
- **Deterministic, reviewable JSON** — diff it, version it, test it.

## Install

```bash
npm install @heumsi/slackmd
```

## Usage

### Library

```ts
import { slackmd } from "@heumsi/slackmd";

const { blocks, warnings } = slackmd(markdown, { engine: "rich_text" });
// blocks: ready for chat.postMessage({ channel, blocks })
```

### CLI

```bash
slackmd notes.md -o out.json
cat notes.md | slackmd --engine markdown --pretty
```

## How it maps

slackmd targets the **message surface** (`chat.postMessage`) and anchors on message-safe blocks.

| Markdown | Block Kit |
|---|---|
| Headings | `header` block (H1–H2) / bold text (H3+) |
| Paragraphs, **bold**, _italic_, `code`, links | `rich_text` |
| Lists (nested, ordered, task) | `rich_text_list` |
| Blockquotes | `rich_text_quote` |
| Code blocks | `rich_text_preformatted` |
| `---` | `divider` |
| `![alt](url)` | `image` block |
| GFM tables | `table` block |

### Rendering engines

- **`rich_text`** (default) — parses Markdown and emits fully structured Block Kit. Full control, broad compatibility.
- **`markdown`** (option) — passes prose through Slack's native `markdown` block, intercepting only what it can't render well (images, directives).

### Directives

Slack-native components that Markdown has no syntax for, expressed with [remark-directive](https://github.com/remarkjs/remark-directive):

```markdown
:::buttons
::button[View docs]{url=https://example.com style=primary}
:::

:::callout{level=warning}
Avoid merging during a deploy.
:::
```

v1 ships `buttons` (→ `actions`), `context` (→ footer), `fields` (→ 2-column section), and `callout` (→ quote + emoji).

## Acknowledgements

Conceptually modeled on [emailmd](https://www.emailmd.dev) by way of "Markdown in, render-target-safe markup out." If you've used emailmd, slackmd should feel immediately familiar.

## License

MIT
