import { describe, expect, it } from "vitest";
import type { FieldNode } from "@/compiler/ast/nodes";
import { API, codes, endpoint, parseSource } from "../helpers";

describe("parser: valid programs", () => {
  it("parses the API declaration", () => {
    const { ast, diagnostics } = parseSource('API University VERSION "1.0.0" DESCRIPTION "Registry"');
    expect(diagnostics).toEqual([]);
    expect(ast.api).toMatchObject({
      type: "Api",
      name: { name: "University" },
      version: { value: "1.0.0" },
      description: { value: "Registry" },
      location: { start: { line: 1, column: 1 }, end: { line: 1, column: 54 } },
    });
  });

  it("parses an endpoint with every statement kind", () => {
    const src = endpoint(`
  METHOD GET
  PATH "/students/{studentId}"
  DESCRIPTION "Fetch one"
  PARAM studentId STRING REQUIRED
  QUERY expand BOOLEAN
  FIELD note STRING
  RESPONSE 200 DESCRIPTION "Found" {
    FIELD id STRING REQUIRED
  }
  RESPONSE 404`, "GetStudent");
    const { ast, diagnostics } = parseSource(src);
    expect(diagnostics).toEqual([]);
    const e = ast.endpoints[0];
    expect(e.name.name).toBe("GetStudent");
    expect(e.method!.value.name).toBe("GET");
    expect(e.path!.value.value).toBe("/students/{studentId}");
    expect(e.description!.value).toBe("Fetch one");
    expect(e.parameters.map((p) => [p.in, p.name.name])).toEqual([
      ["path", "studentId"],
      ["query", "expand"],
    ]);
    expect(e.fields.map((f) => f.name.name)).toEqual(["note"]);
    expect(e.responses.map((r) => [r.status.value, r.description?.value, r.body?.fields.length])).toEqual([
      [200, "Found", 1],
      [404, undefined, undefined],
    ]);
  });

  it("parses fields with types and all modifiers", () => {
    const src = endpoint(`
  METHOD POST
  PATH "/x"
  FIELD email STRING EMAIL REQUIRED
  FIELD age INTEGER RANGE 16 TO 60
  FIELD username STRING MIN_LENGTH 3 MAX_LENGTH 30 OPTIONAL
  FIELD role STRING ENUM ["admin", "student", "teacher"]
  FIELD score NUMBER RANGE -1.5 TO 99.5 DESCRIPTION "Score"
  FIELD tags ARRAY OF STRING MIN_ITEMS 1 MAX_ITEMS 5
  FIELD address OBJECT { FIELD city STRING REQUIRED } REQUIRED
  FIELD owner Person
  RESPONSE 201`);
    const { ast, diagnostics } = parseSource(src);
    expect(diagnostics).toEqual([]);
    const f = Object.fromEntries(ast.endpoints[0].fields.map((x) => [x.name.name, x])) as Record<string, FieldNode>;
    expect(f.email.modifiers.map((m) => m.type)).toEqual(["EmailConstraint", "Required"]);
    expect(f.age.modifiers[0]).toMatchObject({ type: "RangeConstraint", min: { value: 16 }, max: { value: 60 } });
    expect(f.username.modifiers.map((m) => m.type)).toEqual(["LengthConstraint", "LengthConstraint", "Optional"]);
    expect(f.role.modifiers[0]).toMatchObject({ type: "EnumConstraint", values: [{ value: "admin" }, { value: "student" }, { value: "teacher" }] });
    expect(f.score.modifiers[0]).toMatchObject({ min: { value: -1.5, isInteger: false }, max: { value: 99.5 } });
    expect(f.tags.dataType).toMatchObject({ type: "ArrayType", element: { type: "PrimitiveType", name: "STRING" } });
    expect(f.address.dataType).toMatchObject({ type: "ObjectType", fields: [{ name: { name: "city" } }] });
    expect(f.address.modifiers.map((m) => m.type)).toEqual(["Required"]);
    expect(f.owner.dataType).toMatchObject({ type: "TypeReference", name: "Person" });
  });

  it("parses models and array responses", () => {
    const src = `${API}MODEL Person { DESCRIPTION "A person" FIELD name STRING }
ENDPOINT List { METHOD GET PATH "/people" RESPONSE 200 ARRAY { FIELD p Person } }`;
    const { ast, diagnostics } = parseSource(src);
    expect(diagnostics).toEqual([]);
    expect(ast.models[0]).toMatchObject({ name: { name: "Person" }, description: { value: "A person" } });
    expect(ast.endpoints[0].responses[0].body).toMatchObject({ isArray: true });
  });

  it("records accurate source locations on nodes", () => {
    const src = endpoint('  METHOD POST\n  PATH "/s"\n  FIELD age INTEGER RANGE 80 TO 16\n  RESPONSE 201');
    const { ast } = parseSource(src);
    const field = ast.endpoints[0].fields[0];
    expect(field.location.start).toMatchObject({ line: 5, column: 3 });
    expect(field.modifiers[0].location).toMatchObject({ start: { line: 5, column: 21 }, end: { line: 5, column: 35 } });
    expect(src.slice(field.modifiers[0].location.start.offset, field.modifiers[0].location.end.offset)).toBe("RANGE 80 TO 16");
  });
});

describe("parser: errors and recovery", () => {
  it("reports a missing API declaration", () => {
    const { diagnostics } = parseSource('ENDPOINT X { METHOD GET PATH "/" RESPONSE 200 }');
    expect(codes(diagnostics)).toEqual(["PAR003"]);
  });

  it("reports a missing closing brace at the opening brace", () => {
    const src = `${API}ENDPOINT A {\n  METHOD GET\n  PATH "/a"\n  RESPONSE 200\n\nENDPOINT B { METHOD GET PATH "/b" RESPONSE 200 }`;
    const { ast, diagnostics } = parseSource(src);
    expect(codes(diagnostics)).toEqual(["PAR002"]);
    expect(diagnostics[0].location!.start).toMatchObject({ line: 2, column: 12 });
    expect(ast.endpoints.map((e) => e.name.name)).toEqual(["A", "B"]);
  });

  it("reports a missing closing brace at end of file", () => {
    const { diagnostics } = parseSource(`${API}ENDPOINT A { METHOD GET PATH "/a" RESPONSE 200`);
    expect(codes(diagnostics)).toEqual(["PAR002"]);
    expect(diagnostics[0].explanation).toContain("end of file");
  });

  it("reports unexpected tokens with their location and recovers", () => {
    const src = endpoint('  METHOD GET\n  PATH "/a"\n  FIELD name STRING banana\n  FIELD ok STRING\n  RESPONSE 200');
    const { ast, diagnostics } = parseSource(src);
    expect(codes(diagnostics)).toEqual(["PAR001"]);
    expect(diagnostics[0].message).toContain("identifier 'banana'");
    expect(diagnostics[0].location!.start).toMatchObject({ line: 5, column: 21 });
    expect(ast.endpoints[0].fields.map((f) => f.name.name)).toEqual(["ok"]);
    expect(ast.endpoints[0].responses).toHaveLength(1);
  });

  it("reports a missing type", () => {
    const { diagnostics } = parseSource(endpoint('METHOD GET PATH "/" FIELD x REQUIRED RESPONSE 200'));
    expect(codes(diagnostics)).toEqual(["PAR006"]);
    expect(diagnostics[0].message).toBe("Expected a type, found keyword 'REQUIRED'");
  });

  it("rejects keywords used as names", () => {
    const { diagnostics } = parseSource(endpoint('METHOD GET PATH "/" FIELD PATH STRING RESPONSE 200'));
    expect(diagnostics[0]).toMatchObject({ code: "PAR006", explanation: expect.stringContaining("reserved keyword") });
  });

  it("reports invalid statement ordering", () => {
    const { diagnostics } = parseSource(endpoint('METHOD POST PATH "/a" RESPONSE 201 FIELD late STRING'));
    expect(codes(diagnostics)).toEqual(["PAR004"]);
    expect(diagnostics[0].message).toBe("FIELD statement cannot appear after RESPONSE");
  });

  it("reports METHOD after PATH and duplicate METHOD", () => {
    expect(codes(parseSource(endpoint('PATH "/a" METHOD GET RESPONSE 200')).diagnostics)).toEqual(["PAR004"]);
    expect(codes(parseSource(endpoint('METHOD GET METHOD POST PATH "/a" RESPONSE 200')).diagnostics)).toEqual(["PAR004"]);
  });

  it("reports duplicate API declarations", () => {
    expect(codes(parseSource(`${API}${API}`).diagnostics)).toEqual(["PAR005"]);
  });

  it("reports a malformed RANGE", () => {
    const { diagnostics } = parseSource(endpoint('METHOD GET PATH "/" QUERY n INTEGER RANGE 1 10 RESPONSE 200'));
    expect(diagnostics[0]).toMatchObject({ code: "PAR001", message: expect.stringContaining("Expected TO") });
  });

  it("reports unclosed ENUM lists", () => {
    const { diagnostics } = parseSource(endpoint('METHOD GET PATH "/" QUERY r STRING ENUM ["a" "b"] RESPONSE 200'));
    expect(diagnostics[0].code).toBe("PAR001");
  });

  it("reports a non-integer RESPONSE status", () => {
    expect(codes(parseSource(endpoint('METHOD GET PATH "/" RESPONSE OK')).diagnostics)).toContain("PAR006");
  });

  it("reports unexpected top-level tokens and continues", () => {
    const { ast, diagnostics } = parseSource(`${API}FIELD x STRING\nENDPOINT A { METHOD GET PATH "/a" RESPONSE 200 }`);
    expect(codes(diagnostics)).toEqual(["PAR001"]);
    expect(ast.endpoints).toHaveLength(1);
  });

  it("terminates and never throws on adversarial token streams", () => {
    const inputs = ["", "{", "}", "API", 'API X VERSION "1" ENDPOINT', "ENDPOINT {{{{", "MODEL M { FIELD", 'API X VERSION "1" ENDPOINT E { FIELD a OBJECT { FIELD b OBJECT {', "} } } ] [ ,", "RESPONSE RESPONSE RESPONSE"];
    for (const s of inputs) expect(() => parseSource(s)).not.toThrow();
  });
});
