import { compile } from "@/compiler";

/** Compiles and fails the test with the error list unless compilation succeeded. */
export function compileOk(source: string) {
  const result = compile(source);
  const errors = result.diagnostics.filter((d) => d.severity === "error");
  if (!result.success || errors.length) {
    throw new Error("Expected successful compile: " + errors.map((d) => `${d.code} ${d.message}`).join("; "));
  }
  return result;
}
