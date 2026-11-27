import { describe, expect, it } from "vitest";
import { compile, runScenarios, tokenize } from "@/compiler";
import { MAX_SCHEMA_DEPTH } from "@/compiler/limits";
import { compileOk } from "../compile-helpers";

const API = 'API T VERSION "1.0.0"\n';
const codes = (src: string) => compile(src).diagnostics.map((d) => d.code);

function nestedObjects(levels: number): string {
  let field = "FIELD leaf STRING REQUIRED MAX_LENGTH 4";
  for (let i = 0; i < levels; i++) field = `FIELD o${i} OBJECT { ${field} } REQUIRED`;
  return field;
}

describe("audit regressions", () => {
  it("F1: nesting deeper than 6 levels compiles and every constraint gets scenarios", () => {
    // request object (1) + 30 OBJECT levels = depth 31 <= 32
    const r = compileOk(`${API}ENDPOINT E { METHOD POST PATH "/x" ${nestedObjects(30)} RESPONSE 200 }`);
    const runs = runScenarios(r.artifacts!.scenarios, r.artifacts!.jsonSchema);
    expect(runs.every((x) => x.passed)).toBe(true);
    // The deepest constraint (MAX_LENGTH on the leaf) still produces an invalid scenario.
    expect(r.artifacts!.scenarios.scenarios.some((s) => s.category === "too-long")).toBe(true);
  });

  it("F1: schema depth limit is enforced at exactly MAX_SCHEMA_DEPTH, including through models", () => {
    expect(compile(`${API}ENDPOINT E { METHOD POST PATH "/x" ${nestedObjects(MAX_SCHEMA_DEPTH - 1)} RESPONSE 200 }`).success).toBe(true);
    expect(codes(`${API}ENDPOINT E { METHOD POST PATH "/x" ${nestedObjects(MAX_SCHEMA_DEPTH)} RESPONSE 200 }`)).toEqual(["SEM025"]);
    // A chain of models, each shallow, that is too deep in total.
    const models = Array.from({ length: MAX_SCHEMA_DEPTH }, (_, i) => `MODEL M${i} { FIELD next ${i + 1 < MAX_SCHEMA_DEPTH ? `M${i + 1}` : "STRING"} }`).join("\n");
    expect(codes(`${API}${models}\nENDPOINT E { METHOD POST PATH "/x" FIELD m M0 RESPONSE 200 }`)).toContain("SEM025");
  });

  it("F2: pathological nesting reports PAR007 instead of overflowing the stack", () => {
    const deep = "ARRAY OF ".repeat(5000) + "STRING";
    const r = compile(`${API}ENDPOINT E { METHOD POST PATH "/x" FIELD a ${deep} RESPONSE 200 }`);
    expect(r.diagnostics.map((d) => d.code)).toEqual(["PAR007"]);
    expect(r.diagnostics[0].location!.start.line).toBe(2);
    expect(r.stages.find((s) => s.id === "parser")!.status).toBe("failed");
  });

  it("F3: __proto__ is rejected as a name instead of silently vanishing from schemas", () => {
    expect(codes(`${API}ENDPOINT E { METHOD POST PATH "/x" FIELD __proto__ STRING RESPONSE 200 }`)).toEqual(["SEM026"]);
    expect(codes(`${API}MODEL __proto__ { FIELD a STRING }\nENDPOINT E { METHOD POST PATH "/x" FIELD m __proto__ RESPONSE 200 }`)).toContain("SEM026");
    expect(codes(`${API}ENDPOINT E { METHOD GET PATH "/x" QUERY __proto__ STRING RESPONSE 200 }`)).toEqual(["SEM026"]);
  });

  it("F3: ordinary Object.prototype names work as field names", () => {
    const r = compileOk(`${API}ENDPOINT E { METHOD POST PATH "/x" FIELD constructor STRING REQUIRED FIELD toString INTEGER RESPONSE 200 }`);
    expect(Object.keys((r.artifacts!.jsonSchema.$defs.ERequest as { properties: object }).properties)).toEqual(["constructor", "toString"]);
    expect(runScenarios(r.artifacts!.scenarios, r.artifacts!.jsonSchema).every((x) => x.passed)).toBe(true);
  });

  it("F4: the unknown-property scenario never reuses a declared field name", () => {
    const r = compileOk(`${API}ENDPOINT E { METHOD POST PATH "/x" FIELD unexpectedField STRING FIELD unexpectedField2 STRING RESPONSE 200 }`);
    const runs = runScenarios(r.artifacts!.scenarios, r.artifacts!.jsonSchema);
    expect(runs.filter((x) => !x.passed)).toEqual([]);
    expect(r.artifacts!.scenarios.scenarios.find((s) => s.category === "unknown-property")!.input).toHaveProperty("unexpectedField3", true);
  });

  it("F5: a lone CR ends a line, as it does in the editor", () => {
    const { tokens } = tokenize("API\rX\r\nY\nZ");
    expect(tokens.map((t) => [t.lexeme, t.line, t.column])).toEqual([
      ["API", 1, 1],
      ["X", 2, 1],
      ["Y", 3, 1],
      ["Z", 4, 1],
      ["", 4, 2],
    ]);
    expect(tokenize('"abc\rdef"').diagnostics[0].code).toBe("LEX002");
  });

  it("F6: a body on a HEAD response is a warning", () => {
    expect(codes(`${API}ENDPOINT E { METHOD HEAD PATH "/x" RESPONSE 200 { FIELD a STRING } }`)).toEqual(["SEM106"]);
  });
});
