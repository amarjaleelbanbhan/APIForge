import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { compile, runScenarios, RuntimeValidator } from "@/compiler";

/** Keeps PRESENTATION.md honest: the demo contract and every promised result are checked here. */
const doc = fs.readFileSync("PRESENTATION.md", "utf8");
const blocks = [...doc.matchAll(/```apiforge\n([\s\S]*?)```/g)].map((m) => m[1]);
const demo = blocks.find((b) => b.includes("API Library"))!;

function diag(source: string) {
  const r = compile(source);
  return { r, d: r.diagnostics.map((x) => ({ code: x.code, message: x.message, line: x.location?.start.line, column: x.location?.start.column, suggestion: x.suggestion })) };
}

describe("PRESENTATION.md demo script", () => {
  it("every apiforge block compiles with no diagnostics", () => {
    expect(blocks.length).toBeGreaterThanOrEqual(2);
    for (const b of blocks) {
      const r = compile(b);
      expect(r.diagnostics).toEqual([]);
      expect(r.success).toBe(true);
    }
  });

  it("steps 2-8: tokens, artifacts and scenarios", () => {
    const r = compile(demo);
    expect(r.tokens).toHaveLength(145);
    expect(r.artifacts!.files.map((f) => f.fileName)).toContain("library.schema.json");
    const ts = r.artifacts!.files.find((f) => f.id === "typescript")!.content;
    expect(ts).toMatch(/export interface AddBookRequest \{[\s\S]*?year\?: number;[\s\S]*?authorEmail: string;/);
    const runs = runScenarios(r.artifacts!.scenarios, r.artifacts!.jsonSchema);
    expect(runs).toHaveLength(82);
    expect(runs.every((x) => x.passed)).toBe(true);
  });

  it("step 9: inverted range", () => {
    const { r, d } = diag(demo.replace(/(FIELD year INTEGER )RANGE 1450 TO 2100(\n    FIELD genre STRING ENUM \["fiction", "science", "history"\]\n    FIELD authorEmail)/, "$1RANGE 2100 TO 1450$2"));
    expect(d).toEqual([{ code: "SEM004", message: "Invalid constraint: RANGE 2100 TO 1450", line: 26, column: 24, suggestion: "RANGE 1450 TO 2100" }]);
    expect(r.stages.map((s) => s.status)).toEqual(["passed", "passed", "failed", "skipped", "skipped", "skipped"]);
  });

  it("step 11: missing brace", () => {
    const { d } = diag(demo.replace('    RESPONSE 422 DESCRIPTION "Validation failed"\n}', '    RESPONSE 422 DESCRIPTION "Validation failed"\n'));
    expect(d.map(({ code, message, line, column }) => ({ code, message, line, column }))).toEqual([
      { code: "PAR002", message: "Missing closing '}' for endpoint 'AddBook'", line: 21, column: 18 },
    ]);
  });

  it("step 12 and optional errors", () => {
    expect(diag(demo.replace("METHOD POST", "METHOD post")).d).toEqual([
      { code: "SEM007", message: "Invalid HTTP method 'post'", line: 22, column: 12, suggestion: "METHOD POST" },
    ]);
    expect(diag(demo.replace("PARAM bookId", "PARAM id")).d.map((x) => x.code)).toEqual(["SEM002", "SEM010"]);
    expect(diag(demo.replace("authorEmail STRING EMAIL", "authorEmail INTEGER EMAIL")).d.map((x) => x.message)).toEqual(["Constraint EMAIL cannot be applied to INTEGER"]);
    const lex = compile(demo.replace("MAX_ITEMS 5", "MAX_ITEMS 5 @"));
    expect(lex.diagnostics.map((x) => x.message)).toEqual(["Invalid character '@'"]);
    expect(lex.stages.slice(0, 2).map((s) => s.status)).toEqual(["failed", "passed"]);
  });

  it("step 16: playground problems", () => {
    const json = doc.match(/```json\n(.*)\n```/)![1];
    const r = compile(demo);
    const v = new RuntimeValidator(r.artifacts!.jsonSchema);
    const listed = [...doc.matchAll(/^- `(\/.*)`$/gm)].map((m) => m[1]);
    expect(v.validate("AddBookRequest", JSON.parse(json)).issues.map((i) => `${i.instancePath || "/"} ${i.message}`)).toEqual(listed);
    const example = r.artifacts!.scenarios.scenarios.find((s) => s.id === "AddBook.request.valid-full")!.input;
    expect(v.validate("AddBookRequest", example).valid).toBe(true);
  });
});
