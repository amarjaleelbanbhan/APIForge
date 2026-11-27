import { describe, expect, it } from "vitest";
import { compileOk } from "../compile-helpers";
import { RuntimeValidator, parseJsonInput } from "@/compiler";

const result = compileOk(`API Shop VERSION "1.0.0"
ENDPOINT CreateUser {
  METHOD POST
  PATH "/users"
  FIELD name STRING REQUIRED MIN_LENGTH 3 MAX_LENGTH 10
  FIELD email STRING EMAIL REQUIRED
  FIELD age INTEGER RANGE 16 TO 60
  FIELD role STRING ENUM ["admin", "student"]
  RESPONSE 201
}`);
const validator = new RuntimeValidator(result.artifacts!.jsonSchema);
const ok = { name: "Ayesha", email: "ayesha@example.com", age: 20, role: "admin" };
const check = (value: unknown) => validator.validate("CreateUserRequest", value);

describe("runtime validation", () => {
  it("accepts valid requests", () => {
    expect(check(ok)).toEqual({ valid: true, issues: [] });
    expect(check({ name: "Bob", email: "b@b.co" }).valid).toBe(true);
  });

  it("reports missing required fields", () => {
    const { valid, issues } = check({ name: "Ayesha" });
    expect(valid).toBe(false);
    expect(issues.map((i) => i.message)).toEqual(["missing required property 'email'"]);
  });

  it("reports wrong primitive types", () => {
    expect(check({ ...ok, age: "20" }).issues[0]).toMatchObject({ instancePath: "/age", keyword: "type" });
    expect(check({ ...ok, age: 20.5 }).issues[0]).toMatchObject({ instancePath: "/age", keyword: "type" });
    expect(check("not an object").issues[0]).toMatchObject({ instancePath: "", keyword: "type" });
  });

  it("reports invalid emails", () => {
    expect(check({ ...ok, email: "nope" }).issues[0]).toMatchObject({ instancePath: "/email", keyword: "format" });
  });

  it("reports boundary violations at both ends, and accepts the boundaries", () => {
    expect(check({ ...ok, age: 15 }).issues[0].keyword).toBe("minimum");
    expect(check({ ...ok, age: 61 }).issues[0].keyword).toBe("maximum");
    expect(check({ ...ok, age: 16 }).valid).toBe(true);
    expect(check({ ...ok, age: 60 }).valid).toBe(true);
    expect(check({ ...ok, name: "Al" }).issues[0].keyword).toBe("minLength");
    expect(check({ ...ok, name: "A".repeat(11) }).issues[0].keyword).toBe("maxLength");
  });

  it("reports invalid enumerations and unknown properties", () => {
    expect(check({ ...ok, role: "root" }).issues[0]).toMatchObject({ keyword: "enum", message: 'must be one of ["admin","student"]' });
    expect(check({ ...ok, extra: 1 }).issues[0]).toMatchObject({ keyword: "additionalProperties", message: "unknown property 'extra' is not allowed" });
  });

  it("parses JSON input safely", () => {
    expect(parseJsonInput('{"a":1}')).toEqual({ ok: true, value: { a: 1 } });
    expect(parseJsonInput("")).toMatchObject({ ok: false });
    expect(parseJsonInput("{a:1}")).toMatchObject({ ok: false, error: expect.stringContaining("Invalid JSON") });
  });

  it("rejects unknown schema names", () => {
    expect(() => validator.validate("Nope", {})).toThrow("Unknown schema 'Nope'");
  });
});
