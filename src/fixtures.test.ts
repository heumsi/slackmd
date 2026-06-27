import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { slackmd } from "./index.js";

const dir = join(process.cwd(), "test", "fixtures");

describe("fixtures", () => {
  for (const name of readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)) {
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
