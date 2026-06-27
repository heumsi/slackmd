import { describe, it, expect } from "vitest";
import { VERSION } from "./index.js";

describe("toolchain", () => {
  it("loads the entry module", () => {
    expect(VERSION).toBe("0.0.0");
  });
});
