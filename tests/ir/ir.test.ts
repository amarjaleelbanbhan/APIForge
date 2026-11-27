import { describe, expect, it } from "vitest";
import { buildIR } from "@/compiler/ir/builder";
import { API, endpoint, parseSource } from "../helpers";

function ir(src: string) {
  return buildIR(parseSource(src).ast);
}

describe("IR builder", () => {
  it("normalises an endpoint", () => {
    const doc = ir(
      `${API}ENDPOINT GetStudent {
  METHOD GET
  PATH "/students/{studentId}"
  PARAM studentId STRING
  QUERY expand BOOLEAN REQUIRED
  QUERY limit INTEGER
  RESPONSE 404
  RESPONSE 200 { FIELD id STRING REQUIRED FIELD age INTEGER RANGE 16 TO 60 }
}`,
    );
    expect(doc.api).toEqual({ name: "Test", version: "1.0.0" });
    expect(doc.endpoints[0]).toEqual({
      name: "GetStudent",
      method: "get",
      path: "/students/{studentId}",
      parameters: [
        { name: "studentId", in: "path", required: true, schema: { kind: "string" } },
        { name: "expand", in: "query", required: true, schema: { kind: "boolean" } },
        { name: "limit", in: "query", required: false, schema: { kind: "integer" } },
      ],
      responses: [
        {
          status: 200,
          description: "OK",
          body: {
            kind: "object",
            properties: [
              { name: "id", required: true, schema: { kind: "string" } },
              { name: "age", required: false, schema: { kind: "integer", minimum: 16, maximum: 60 } },
            ],
          },
        },
        { status: 404, description: "Not Found" },
      ],
    });
  });

  it("lowers constraints, arrays, nested objects and references", () => {
    const doc = ir(
      `${API}MODEL Tag { FIELD label STRING REQUIRED }
ENDPOINT Create {
  METHOD POST
  PATH "/x"
  FIELD email STRING EMAIL REQUIRED MIN_LENGTH 6 MAX_LENGTH 100 DESCRIPTION "Contact"
  FIELD role STRING ENUM ["a", "b"]
  FIELD tags ARRAY OF STRING MIN_ITEMS 1 MAX_ITEMS 3 MAX_LENGTH 5 DESCRIPTION "Labels"
  FIELD meta OBJECT { FIELD n NUMBER ENUM [1, 2.5] } REQUIRED
  FIELD tag Tag
  RESPONSE 201 DESCRIPTION "Made" ARRAY { FIELD id STRING }
}`,
    );
    const e = doc.endpoints[0];
    expect(e.requestBody!.properties).toEqual([
      { name: "email", required: true, schema: { kind: "string", format: "email", minLength: 6, maxLength: 100, description: "Contact" } },
      { name: "role", required: false, schema: { kind: "string", enum: ["a", "b"] } },
      { name: "tags", required: false, schema: { kind: "array", items: { kind: "string", maxLength: 5 }, minItems: 1, maxItems: 3, description: "Labels" } },
      { name: "meta", required: true, schema: { kind: "object", properties: [{ name: "n", required: false, schema: { kind: "number", enum: [1, 2.5] } }] } },
      { name: "tag", required: false, schema: { kind: "ref", model: "Tag" } },
    ]);
    expect(e.responses[0]).toEqual({
      status: 201,
      description: "Made",
      body: { kind: "array", items: { kind: "object", properties: [{ name: "id", required: false, schema: { kind: "string" } }] } },
    });
    expect(doc.models).toEqual([{ name: "Tag", schema: { kind: "object", properties: [{ name: "label", required: true, schema: { kind: "string" } }] } }]);
  });

  it("is independent of DSL syntax (pure JSON data)", () => {
    const doc = ir(endpoint('METHOD GET PATH "/" RESPONSE 200'));
    expect(JSON.parse(JSON.stringify(doc))).toEqual(doc);
    expect(JSON.stringify(doc)).not.toContain("location");
  });
});
