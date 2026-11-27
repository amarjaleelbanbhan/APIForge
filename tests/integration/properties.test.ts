import { describe, expect, it } from "vitest";
import SwaggerParser from "@apidevtools/swagger-parser";
import { compile, runScenarios, tokenize, type IRSchema } from "@/compiler";

/** Small deterministic PRNG so failures are reproducible from the seed. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5) >>> 0;
    return ((s ^ (s >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** Generates a random *valid* contract from the grammar, together with the constraints it declares. */
function randomContract(seed: number): string {
  const r = rng(seed);
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)];
  const int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  let n = 0;
  const name = (p: string) => `${p}${n++}`;

  const primitive = (): string => {
    switch (pick(["s", "i", "n", "b", "e", "en", "ie"])) {
      case "s": {
        const lo = int(0, 5);
        return `STRING MIN_LENGTH ${lo} MAX_LENGTH ${lo + int(0, 20)}`;
      }
      case "e":
        return `STRING EMAIL MAX_LENGTH ${int(20, 254)}`;
      case "en":
        return `STRING ENUM ["a${int(0, 9)}", "b", "c"]`;
      case "i": {
        const lo = int(-50, 50);
        return `INTEGER RANGE ${lo} TO ${lo + int(0, 100)}`;
      }
      case "ie":
        return `INTEGER ENUM [${int(-5, 0)}, ${int(1, 5)}]`;
      case "n": {
        const lo = int(-100, 100) / 4;
        return `NUMBER RANGE ${lo} TO ${lo + int(1, 40) / 8}`;
      }
      default:
        return "BOOLEAN";
    }
  };
  const fields = (depth: number, count: number, models: string[]): string =>
    Array.from({ length: count }, () => {
      const req = r() < 0.5 ? " REQUIRED" : "";
      const roll = r();
      if (depth < 3 && roll < 0.15) return `FIELD ${name("o")} OBJECT { ${fields(depth + 1, int(1, 3), models)} }${req}`;
      if (depth < 3 && roll < 0.3) {
        const lo = int(0, 2);
        return `FIELD ${name("a")} ARRAY OF ${primitive()} MIN_ITEMS ${lo} MAX_ITEMS ${lo + int(0, 3)}${req}`;
      }
      if (models.length && roll < 0.4) return `FIELD ${name("m")} ${pick(models)}${req}`;
      return `FIELD ${name("f")} ${primitive()}${req}`;
    }).join("\n    ");

  const models: string[] = [];
  const modelDecls: string[] = [];
  for (let i = 0; i < int(0, 2); i++) {
    const m = `Model${i}`;
    modelDecls.push(`MODEL ${m} {\n    ${fields(1, int(1, 3), [...models])}\n}`);
    models.push(m);
  }
  const endpoints = Array.from({ length: int(1, 4) }, (_, i) => {
    const method = pick(["GET", "POST", "PUT", "PATCH", "DELETE"]);
    const hasParam = r() < 0.5;
    const body = method === "POST" || method === "PUT" || method === "PATCH" ? fields(1, int(1, 4), models) : "";
    return `ENDPOINT Op${i} {
    METHOD ${method}
    PATH "/r${i}${hasParam ? "/{id}" : ""}"
    ${hasParam ? `PARAM id ${primitive()}` : ""}
    ${r() < 0.5 ? `QUERY q ${primitive()}` : ""}
    ${body}
    RESPONSE ${pick([200, 201])} ${r() < 0.5 ? "ARRAY " : ""}{ ${fields(1, int(1, 3), models)} }
    RESPONSE 404
}`;
  });
  // Models referenced nowhere would only add SEM104 warnings; reference them all from a final endpoint.
  const user = models.length ? `ENDPOINT UseModels { METHOD POST PATH "/models" ${models.map((m, i) => `FIELD u${i} ${m}`).join(" ")} RESPONSE 204 }` : "";
  return [`API Random${seed} VERSION "1.0.${seed}"`, ...modelDecls, ...endpoints, user].join("\n\n");
}

function constraintCount(s: IRSchema, seen = new Set<string>()): number {
  switch (s.kind) {
    case "string":
      return (s.format ? 1 : 0) + (s.minLength !== undefined ? 1 : 0) + (s.maxLength !== undefined ? 1 : 0) + (s.enum ? 1 : 0);
    case "integer":
    case "number":
      return (s.minimum !== undefined ? 1 : 0) + (s.maximum !== undefined ? 1 : 0) + (s.enum ? 1 : 0);
    case "array":
      return (s.minItems !== undefined ? 1 : 0) + (s.maxItems !== undefined ? 1 : 0) + constraintCount(s.items, seen);
    case "object":
      return s.properties.reduce((a, p) => a + (p.required ? 1 : 0) + constraintCount(p.schema, seen), 0);
    default:
      return 0;
  }
}

function jsonConstraintCount(node: unknown): number {
  if (Array.isArray(node)) return node.reduce((a, v) => a + jsonConstraintCount(v), 0);
  if (!node || typeof node !== "object") return 0;
  let n = 0;
  for (const [k, v] of Object.entries(node)) {
    if (["format", "minLength", "maxLength", "enum", "minimum", "maximum", "minItems", "maxItems"].includes(k)) n++;
    else if (k === "required" && Array.isArray(v)) n += v.length;
    else if (k !== "enum") n += jsonConstraintCount(v);
  }
  return n;
}

describe("property: random valid contracts", () => {
  const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);

  it("compile, validate, and pass every generated scenario", { timeout: 180_000 }, async () => {
    for (const seed of SEEDS) {
      const source = randomContract(seed);
      const r = compile(source);
      expect(r.diagnostics.filter((d) => d.severity === "error"), `seed ${seed}\n${source}`).toEqual([]);
      expect(r.success, `seed ${seed}`).toBe(true);
      const runs = runScenarios(r.artifacts!.scenarios, r.artifacts!.jsonSchema);
      expect(runs.filter((x) => !x.passed).map((x) => x.scenario.id), `seed ${seed}`).toEqual([]);
      await SwaggerParser.validate(structuredClone(r.artifacts!.openapi) as never);
    }
  });

  it("generators preserve every IR constraint in JSON Schema", () => {
    for (const seed of SEEDS) {
      const r = compile(randomContract(seed));
      const ir = r.ir!;
      let expected = ir.models.reduce((a, m) => a + constraintCount(m.schema), 0);
      for (const e of ir.endpoints) {
        if (e.requestBody) expected += constraintCount(e.requestBody);
        for (const res of e.responses) if (res.body) expected += constraintCount(res.body);
        if (e.parameters.length) expected += constraintCount({ kind: "object", properties: e.parameters.map((p) => ({ name: p.name, required: p.required, schema: p.schema })) });
      }
      expect(jsonConstraintCount(r.artifacts!.jsonSchema.$defs), `seed ${seed}`).toBe(expected);
    }
  });

  it("is deterministic", () => {
    for (const seed of SEEDS.slice(0, 10)) {
      const src = randomContract(seed);
      expect(compile(src).artifacts!.files).toEqual(compile(src).artifacts!.files);
    }
  });
});

describe("property: arbitrary input", () => {
  const CHARS = 'APIENDPOINTFIELDSTRING{}[],"\\/-.0123456789 \n\r\tabcxyz@#é😀';

  it("lexer tokens stay in bounds, are ordered, and match the source text", () => {
    const r = rng(7);
    for (let i = 0; i < 500; i++) {
      const len = Math.floor(r() * 120);
      let src = "";
      for (let j = 0; j < len; j++) src += [...CHARS][Math.floor(r() * [...CHARS].length)];
      const { tokens } = tokenize(src);
      let prevEnd = 0;
      for (const t of tokens) {
        expect(t.start).toBeGreaterThanOrEqual(prevEnd);
        expect(t.end).toBeGreaterThanOrEqual(t.start);
        expect(t.end).toBeLessThanOrEqual(src.length);
        expect(src.slice(t.start, t.end)).toBe(t.lexeme);
        const before = src.slice(0, t.start).split(/\r\n|\r|\n/);
        expect(t.line).toBe(before.length);
        expect(t.column).toBe(before[before.length - 1].length + 1);
        prevEnd = t.end;
      }
      expect(tokens.at(-1)!.type).toBe("EOF");
    }
  });

  it("mutated valid contracts never crash and never succeed with errors", () => {
    const r = rng(99);
    for (let i = 0; i < 300; i++) {
      const base = randomContract(1 + (i % 20));
      const chars = [...base];
      for (let k = 0; k < 1 + Math.floor(r() * 4); k++) {
        const at = Math.floor(r() * chars.length);
        const op = r();
        if (op < 0.4) chars.splice(at, 1);
        else if (op < 0.8) chars.splice(at, 0, [...CHARS][Math.floor(r() * [...CHARS].length)]);
        else chars.splice(at, Math.floor(r() * 20));
      }
      const res = compile(chars.join(""));
      expect(res.diagnostics.some((d) => d.code === "GEN001")).toBe(false);
      if (res.success) expect(res.diagnostics.some((d) => d.severity === "error")).toBe(false);
      else expect(res.artifacts).toBeUndefined();
      for (const d of res.diagnostics) {
        if (d.location) expect(d.location.end.offset).toBeLessThanOrEqual(chars.join("").length);
      }
    }
  });
});
