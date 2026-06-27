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

  it("emits compact JSON with --minify", async () => {
    const { stdout } = await runCli(["--minify"], "# Hi");
    expect(stdout).not.toContain("\n");
    expect(JSON.parse(stdout).blocks[0].type).toBe("header");
  });
});
