import { describe, expect, it } from "vitest";
import type { Diagnostic } from "@/compiler/diagnostics";
import { analyze } from "@/compiler/semantic/analyzer";
import { API, codes, endpoint, parseSource } from "../helpers";

/** Semantic diagnostics of syntactically valid source. */
function semantic(source: string): Diagnostic[] {
  const { ast, diagnostics, lex } = parseSource(source);
  if (lex.diagnostics.length || diagnostics.length) {
    throw new Error("Expected syntactically valid source: " + [...lex.diagnostics, ...diagnostics].map((d) => d.message).join("; "));
  }
  return analyze(ast).diagnostics;
}

const post = (fields: string) => endpoint(`METHOD POST\nPATH "/s"\n${fields}\nRESPONSE 201`, "CreateStudent");

describe("semantic analysis", () => {
  it("accepts a valid contract with no diagnostics", () => {
    expect(semantic(post("FIELD name STRING REQUIRED\nFIELD email STRING EMAIL REQUIRED\nFIELD age INTEGER RANGE 16 TO 60"))).toEqual([]);
  });

  it("detects duplicate endpoints", () => {
    const src = `${API}ENDPOINT A { METHOD GET PATH "/a" RESPONSE 200 }\nENDPOINT A { METHOD GET PATH "/b" RESPONSE 200 }`;
    const d = semantic(src);
    expect(codes(d)).toEqual(["SEM001"]);
    expect(d[0].location!.start).toMatchObject({ line: 3, column: 10 });
  });

  it("detects duplicate fields in the same scope, but allows them in different scopes", () => {
    expect(codes(semantic(post("FIELD name STRING\nFIELD name STRING")))).toEqual(["SEM005"]);
    expect(semantic(post("FIELD name STRING\nFIELD inner OBJECT { FIELD name STRING }"))).toEqual([]);
  });

  it("detects undeclared and unused path parameters", () => {
    const src = endpoint('METHOD GET\nPATH "/s/{id}"\nPARAM other STRING\nRESPONSE 200');
    expect(codes(semantic(src)).sort()).toEqual(["SEM002", "SEM010"]);
  });

  it("requires path placeholders to be PARAM, not QUERY", () => {
    expect(codes(semantic(endpoint('METHOD GET\nPATH "/s/{id}"\nQUERY id STRING\nRESPONSE 200')))).toEqual(["SEM002"]);
  });

  it("detects duplicate parameters and optional path parameters", () => {
    expect(codes(semantic(endpoint('METHOD GET PATH "/s" QUERY q STRING QUERY q STRING RESPONSE 200')))).toEqual(["SEM006"]);
    expect(codes(semantic(endpoint('METHOD GET PATH "/s/{id}" PARAM id STRING OPTIONAL RESPONSE 200')))).toEqual(["SEM020"]);
  });

  it("produces the documented diagnostic for an inverted range", () => {
    const d = semantic(post("FIELD age INTEGER RANGE 80 TO 16"));
    expect(d).toHaveLength(1);
    expect(d[0]).toMatchObject({
      code: "SEM004",
      severity: "error",
      message: "Invalid constraint: RANGE 80 TO 16",
      explanation: "The minimum value cannot exceed the maximum value.",
      suggestion: "RANGE 16 TO 80",
      context: { Endpoint: "CreateStudent", Field: "age" },
      location: { start: { line: 5, column: 19 } },
    });
  });

  it("validates length and item bounds", () => {
    expect(codes(semantic(post("FIELD u STRING MIN_LENGTH 30 MAX_LENGTH 3")))).toEqual(["SEM004"]);
    expect(codes(semantic(post("FIELD u STRING MIN_LENGTH 2.5")))).toEqual(["SEM004"]);
    expect(codes(semantic(post("FIELD u STRING MAX_LENGTH -1")))).toEqual(["SEM004"]);
    expect(codes(semantic(post("FIELD t ARRAY OF STRING MIN_ITEMS 5 MAX_ITEMS 2")))).toEqual(["SEM004"]);
    expect(codes(semantic(post("FIELD a INTEGER RANGE 1.5 TO 3")))).toEqual(["SEM004"]);
    expect(codes(semantic(post("FIELD e STRING EMAIL MAX_LENGTH 4")))).toEqual(["SEM004"]);
    expect(codes(semantic(post("FIELD e STRING MAX_LENGTH 100000")))).toEqual(["SEM004"]);
  });

  it("rejects incorrect type/constraint combinations", () => {
    for (const f of [
      "FIELD e INTEGER EMAIL",
      "FIELD a STRING RANGE 1 TO 2",
      "FIELD b BOOLEAN ENUM [1]",
      "FIELD n NUMBER MIN_LENGTH 1",
      "FIELD s STRING MIN_ITEMS 1",
      "FIELD o OBJECT { FIELD x STRING } EMAIL",
    ]) {
      expect(codes(semantic(post(f))), f).toEqual(["SEM003"]);
    }
  });

  it("applies value constraints of arrays to their elements", () => {
    expect(semantic(post("FIELD tags ARRAY OF STRING MAX_LENGTH 10 MIN_ITEMS 1"))).toEqual([]);
    expect(codes(semantic(post("FIELD tags ARRAY OF BOOLEAN EMAIL")))).toEqual(["SEM003"]);
  });

  it("validates enumerations", () => {
    expect(codes(semantic(post("FIELD r STRING ENUM []")))).toEqual(["SEM009"]);
    expect(codes(semantic(post('FIELD r STRING ENUM ["a", "a"]')))).toEqual(["SEM009"]);
    expect(codes(semantic(post("FIELD r STRING ENUM [1]")))).toEqual(["SEM009"]);
    expect(codes(semantic(post('FIELD r INTEGER ENUM ["1"]')))).toEqual(["SEM009"]);
    expect(codes(semantic(post("FIELD r INTEGER ENUM [1.5]")))).toEqual(["SEM009"]);
    expect(codes(semantic(post("FIELD r INTEGER RANGE 1 TO 3 ENUM [1, 9]")))).toEqual(["SEM009"]);
    expect(codes(semantic(post('FIELD r STRING MAX_LENGTH 2 ENUM ["abc"]')))).toEqual(["SEM009"]);
    expect(semantic(post("FIELD r NUMBER ENUM [1, 2.5]"))).toEqual([]);
  });

  it("validates HTTP methods with a deterministic suggestion", () => {
    const d = semantic(endpoint('METHOD get PATH "/" RESPONSE 200'));
    expect(d[0]).toMatchObject({ code: "SEM007", suggestion: "METHOD GET" });
  });

  it("validates status codes", () => {
    expect(codes(semantic(endpoint('METHOD GET PATH "/" RESPONSE 200 RESPONSE 99')))).toEqual(["SEM008"]);
    expect(codes(semantic(endpoint('METHOD GET PATH "/" RESPONSE 200 RESPONSE 600')))).toEqual(["SEM008"]);
    expect(codes(semantic(endpoint('METHOD GET PATH "/" RESPONSE 200 RESPONSE 200')))).toEqual(["SEM015"]);
  });

  it("requires METHOD, PATH and at least one RESPONSE", () => {
    expect(codes(semantic(endpoint('PATH "/" RESPONSE 200')))).toEqual(["SEM018"]);
    expect(codes(semantic(endpoint("METHOD GET RESPONSE 200")))).toEqual(["SEM018"]);
    expect(codes(semantic(endpoint('METHOD GET PATH "/"')))).toEqual(["SEM024"]);
  });

  it("validates path syntax", () => {
    for (const p of ["students", "/a?b=1", "/a b", "/a/", "/a//b", "/a/{id", "/a/{1x}", "/a/{id}/{id}", "/a/%20"]) {
      expect(codes(semantic(endpoint(`METHOD GET PATH "${p}" RESPONSE 200`))), p).toEqual(["SEM011"]);
    }
  });

  it("detects duplicate operations and conflicting templates", () => {
    const dup = `${API}ENDPOINT A { METHOD GET PATH "/a/{x}" PARAM x STRING RESPONSE 200 }\nENDPOINT B { METHOD GET PATH "/a/{x}" PARAM x STRING RESPONSE 200 }`;
    expect(codes(semantic(dup))).toEqual(["SEM019"]);
    const conflict = `${API}ENDPOINT A { METHOD GET PATH "/a/{x}" PARAM x STRING RESPONSE 200 }\nENDPOINT B { METHOD PUT PATH "/a/{y}" PARAM y STRING RESPONSE 200 }`;
    expect(codes(semantic(conflict))).toEqual(["SEM011"]);
  });

  it("resolves model references and suggests corrections", () => {
    expect(semantic(`${API}MODEL P { FIELD n STRING }\n${endpoint('METHOD GET PATH "/" RESPONSE 200 { FIELD p P }').replace(API, "")}`)).toEqual([]);
    const d = semantic(post("FIELD n string"));
    expect(d[0]).toMatchObject({ code: "SEM012", suggestion: "Did you mean STRING?" });
  });

  it("detects duplicate, recursive, unused and reserved models", () => {
    expect(codes(semantic(`${API}MODEL M { FIELD a STRING }\nMODEL M { FIELD b STRING }\n` + endpoint('METHOD GET PATH "/" RESPONSE 200 { FIELD m M }').replace(API, "")))).toEqual(["SEM013"]);
    expect(codes(semantic(`${API}MODEL A { FIELD b B }\nMODEL B { FIELD a ARRAY OF A }\n` + endpoint('METHOD GET PATH "/" RESPONSE 200 { FIELD a A }').replace(API, "")))).toContain("SEM014");
    expect(codes(semantic(`${API}MODEL Unused { FIELD a STRING }\n` + endpoint('METHOD GET PATH "/" RESPONSE 200').replace(API, "")))).toEqual(["SEM104"]);
    expect(codes(semantic(`${API}MODEL OpRequest { FIELD a STRING }\n` + endpoint('METHOD POST PATH "/" FIELD x OpRequest RESPONSE 200').replace(API, "")))).toEqual(["SEM021"]);
  });

  it("detects conflicting and repeated modifiers", () => {
    expect(codes(semantic(post("FIELD a STRING REQUIRED OPTIONAL")))).toEqual(["SEM016"]);
    expect(codes(semantic(post("FIELD a STRING REQUIRED REQUIRED")))).toEqual(["SEM105"]);
    expect(codes(semantic(post("FIELD a STRING MIN_LENGTH 1 MIN_LENGTH 2")))).toEqual(["SEM017"]);
  });

  it("restricts parameters to primitive types", () => {
    expect(codes(semantic(endpoint('METHOD GET PATH "/" QUERY q ARRAY OF STRING RESPONSE 200')))).toEqual(["SEM023"]);
  });

  it("emits warnings (not errors) for questionable but valid contracts", () => {
    const d = semantic(`API T VERSION "v1"\nENDPOINT A { METHOD GET PATH "/" FIELD x STRING RESPONSE 404 }\nENDPOINT B { METHOD DELETE PATH "/b" RESPONSE 204 { FIELD x STRING } }`);
    expect(codes(d).sort()).toEqual(["SEM101", "SEM102", "SEM103", "SEM106"]);
    expect(d.every((x) => x.severity === "warning")).toBe(true);
  });

  it("reports SEM022 for an empty version", () => {
    expect(codes(semantic('API T VERSION ""'))).toEqual(["SEM022"]);
  });
});
