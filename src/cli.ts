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
