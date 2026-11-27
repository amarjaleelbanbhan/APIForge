import type { JsonSchemaBundle } from "../generators/json-schema";
import type { ScenarioSuite, TestScenario } from "../generators/scenarios";
import { RuntimeValidator, type ValidationIssue } from "./runtime";

export interface ScenarioRunResult {
  scenario: TestScenario;
  /** true when the validator's verdict matches the scenario's expectation */
  passed: boolean;
  actual: "valid" | "invalid";
  /** For invalid scenarios: whether the expected keyword was reported at the expected path. */
  violationMatched?: boolean;
  issues: ValidationIssue[];
}

/**
 * Executes generated scenarios against the generated JSON Schema with Ajv.
 * Scenarios contain JSON data only; nothing is evaluated as code.
 */
export function runScenarios(suite: ScenarioSuite, bundle: JsonSchemaBundle): ScenarioRunResult[] {
  const validator = new RuntimeValidator(bundle);
  return suite.scenarios.map((scenario) => {
    const outcome = validator.validate(scenario.schema, scenario.input);
    const actual = outcome.valid ? "valid" : "invalid";
    let violationMatched: boolean | undefined;
    if (scenario.expect === "invalid" && scenario.violation) {
      const v = scenario.violation;
      violationMatched = outcome.issues.some((i) => i.keyword === v.keyword && i.instancePath === v.instancePath);
    }
    const passed = actual === scenario.expect && (violationMatched ?? true);
    return { scenario, passed, actual, violationMatched, issues: outcome.issues };
  });
}
