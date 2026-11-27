import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { compile, DIAGNOSTIC_CODES } from "@/compiler";
import { DOC_EXAMPLES } from "@/config/doc-examples";
import { GRAMMAR } from "@/config/grammar";

describe("documentation matches the implementation", () => {
  for (const [name, source] of Object.entries(DOC_EXAMPLES)) {
    it(`doc example "${name}" compiles without errors or warnings`, () => {
      const r = compile(source);
      expect(r.diagnostics).toEqual([]);
      expect(r.success).toBe(true);
    });
  }

  it("docs/DSL_SPECIFICATION.md contains the exact grammar used in the app", () => {
    const spec = fs.readFileSync("docs/DSL_SPECIFICATION.md", "utf8");
    expect(spec).toContain(GRAMMAR);
  });

  it("docs/DSL_SPECIFICATION.md lists every diagnostic code", () => {
    const spec = fs.readFileSync("docs/DSL_SPECIFICATION.md", "utf8");
    for (const code of Object.keys(DIAGNOSTIC_CODES)) expect(spec, code).toContain(code);
  });
});
