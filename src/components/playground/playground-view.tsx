"use client";

import { CircleAlert, CircleCheck, FlaskConical, Loader2, Play, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";
import {
  ExampleFactory,
  RuntimeValidator,
  parseJsonInput,
  schemaNames,
  type CompilationResult,
  type IREndpoint,
  type ValidationOutcome,
} from "@/compiler";
import { CodeView, JsonInput } from "@/components/editor/lazy";
import { AppShell } from "@/components/layout/app-shell";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { Button } from "@/components/ui/button";
import { EmptyState, MethodBadge, Status } from "@/components/ui/misc";

interface Target {
  id: string;
  label: string;
  schema: string;
}

function targetsFor(e: IREndpoint): Target[] {
  const out: Target[] = [];
  if (e.requestBody) out.push({ id: "request", label: "Request body", schema: schemaNames.request(e) });
  if (e.parameters.length > 0) out.push({ id: "parameters", label: "Parameters", schema: schemaNames.parameters(e) });
  for (const r of e.responses) if (r.body) out.push({ id: `response-${r.status}`, label: `Response ${r.status}`, schema: schemaNames.response(e, r.status) });
  return out;
}

export function PlaygroundView() {
  const ws = useWorkspace();
  const { activeFile, activeCompilation: result, activeStale: stale, compiling, hydrated } = ws;

  const toolbar = activeFile && (
    <>
      <span className="hidden font-mono text-xs text-muted-strong sm:inline">{activeFile.name}</span>
      <Button size="sm" variant={result && !stale ? "secondary" : "primary"} icon={compiling ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />} onClick={() => void ws.compileActive()} disabled={compiling}>
        {result ? "Recompile" : "Compile"}
      </Button>
    </>
  );

  return (
    <AppShell title="Playground" toolbar={toolbar}>
      <div className="flex shrink-0 items-center gap-2 border-b border-line bg-surface px-3 py-1.5 text-xs text-muted-strong">
        <ShieldCheck size={14} aria-hidden />
        Local contract validation: JSON is checked against the generated JSON Schema with Ajv in this browser. No HTTP request is sent.
      </div>
      {!hydrated ? (
        <EmptyState title="Loading workspace…" />
      ) : !activeFile ? (
        <EmptyState title="No contract selected">Open a contract in the workspace first.</EmptyState>
      ) : !result ? (
        <EmptyState icon={<FlaskConical size={20} />} title="Compile the contract to use the playground" action={<Button variant="primary" onClick={() => void ws.compileActive()}>Compile {activeFile.name}</Button>}>
          The playground validates against schemas generated from the latest compilation.
        </EmptyState>
      ) : !result.ir || !result.artifacts ? (
        <EmptyState title="The last compilation failed">Fix the problems in the workspace and compile again. The playground needs generated schemas.</EmptyState>
      ) : (
        <Playground key={result.sourceHash} result={result} stale={stale} />
      )}
    </AppShell>
  );
}

function Playground({ result, stale }: { result: CompilationResult; stale: boolean }) {
  const ir = result.ir!;
  const bundle = result.artifacts!.jsonSchema;
  const validator = useMemo(() => new RuntimeValidator(bundle), [bundle]);
  const factory = useMemo(() => new ExampleFactory(ir.models), [ir]);

  const [endpointName, setEndpointName] = useState(ir.endpoints[0]?.name ?? "");
  const endpoint = ir.endpoints.find((e) => e.name === endpointName) ?? null;
  const targets = endpoint ? targetsFor(endpoint) : [];
  const [targetId, setTargetId] = useState<string>(targets[0]?.id ?? "");
  const target = targets.find((t) => t.id === targetId) ?? targets[0] ?? null;

  const example = (mode: "full" | "minimal") => {
    if (!target) return "";
    const named = result.artifacts!.scenarios.scenarios.find((s) => s.schema === target.schema && s.category === (mode === "full" ? "valid-full" : "valid-minimal"));
    if (named) return JSON.stringify(named.input, null, 2);
    // Minimal equals full when there are no optional fields.
    return JSON.stringify(factoryExample(factory, endpoint!, target, mode), null, 2);
  };

  const [inputs, setInputs] = useState<Record<string, string>>({});
  const key = `${endpointName}/${target?.id ?? ""}`;
  const input = inputs[key] ?? example("full");
  const [outcome, setOutcome] = useState<{ key: string; input: string; result: ValidationOutcome | { parseError: string } } | null>(null);
  const currentOutcome = outcome && outcome.key === key ? outcome : null;

  const validate = () => {
    if (!target) return;
    const parsed = parseJsonInput(input);
    if (!parsed.ok) {
      setOutcome({ key, input, result: { parseError: parsed.error } });
      return;
    }
    setOutcome({ key, input, result: validator.validate(target.schema, parsed.value) });
  };

  if (ir.endpoints.length === 0) return <EmptyState title="The contract declares no endpoints" />;

  const schemaJson = target ? JSON.stringify(bundle.$defs[target.schema], null, 2) : "";
  const referenced = target ? [...schemaJson.matchAll(/"#\/\$defs\/([A-Za-z0-9_]+)"/g)].map((m) => m[1]) : [];

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      {/* Endpoint list */}
      <nav aria-label="Endpoints" className="shrink-0 border-b border-line bg-surface lg:w-64 lg:border-b-0 lg:border-r">
        <h2 className="px-3 pb-1 pt-2.5 text-2xs font-semibold uppercase tracking-wider text-muted-strong">Endpoints</h2>
        <ul className="flex gap-1 overflow-x-auto px-1.5 pb-2 lg:flex-col lg:overflow-x-visible">
          {ir.endpoints.map((e) => (
            <li key={e.name} className="shrink-0">
              <button
                type="button"
                aria-current={e.name === endpointName ? "true" : undefined}
                onClick={() => {
                  setEndpointName(e.name);
                  setTargetId(targetsFor(e)[0]?.id ?? "");
                }}
                className={`flex w-full items-center gap-2 rounded-sm px-1.5 py-1 text-left text-xs ${e.name === endpointName ? "bg-surface-2 text-fg" : "text-muted-strong hover:bg-surface-2"}`}
              >
                <MethodBadge method={e.method} />
                <span className="min-w-0">
                  <span className="block truncate font-mono">{e.path}</span>
                  <span className="block truncate text-2xs">{e.name}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {endpoint && (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto lg:overflow-hidden">
          <div className="shrink-0 border-b border-line bg-surface px-3 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <MethodBadge method={endpoint.method} />
              <span className="font-mono text-sm" data-testid="playground-path">
                {endpoint.path}
              </span>
              <span className="text-xs text-muted-strong">{endpoint.name}</span>
              {stale && <Status kind="stale">Using the last compilation; the source has changed since.</Status>}
            </div>
            {endpoint.description && <p className="mt-1 text-xs text-muted-strong">{endpoint.description}</p>}
            {targets.length > 0 && (
              <div role="group" aria-label="What to validate" className="mt-2 flex flex-wrap gap-1">
                {targets.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={t.id === target?.id}
                    onClick={() => setTargetId(t.id)}
                    className={`h-7 rounded-sm border px-2 text-xs ${t.id === target?.id ? "border-accent bg-accent-soft text-fg" : "border-line text-muted-strong hover:bg-surface-2"}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {!target ? (
            <EmptyState title="Nothing to validate">This endpoint has no request body, parameters, or response bodies.</EmptyState>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
              <section aria-label="Input" className="flex min-h-0 min-w-0 flex-1 flex-col border-line lg:border-r">
                <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-surface px-3 py-1.5">
                  <h2 className="text-xs font-semibold">{target.label} JSON</h2>
                  <span className="font-mono text-2xs text-muted-strong">{target.schema}</span>
                  <div className="ml-auto flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => setInputs((s) => ({ ...s, [key]: example("full") }))}>
                      Full example
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setInputs((s) => ({ ...s, [key]: example("minimal") }))}>
                      Required only
                    </Button>
                    <Button size="sm" variant="primary" onClick={validate} data-testid="validate-button">
                      Validate
                    </Button>
                  </div>
                </div>
                <div className="h-64 min-h-0 bg-surface lg:h-auto lg:flex-1" data-testid="playground-input">
                  <JsonInput path={`inmemory://playground/${key}.json`} value={input} onChange={(v) => setInputs((s) => ({ ...s, [key]: v }))} label={`${target.label} JSON input`} />
                </div>
                <ValidationResult outcome={currentOutcome?.result ?? null} edited={!!currentOutcome && currentOutcome.input !== input} schema={target.schema} />
              </section>
              <section aria-label="Expected schema" className="flex min-h-72 min-w-0 flex-col lg:min-h-0 lg:w-[42%]">
                <div className="flex shrink-0 items-center gap-2 border-b border-line bg-surface px-3 py-1.5 text-xs">
                  <h2 className="font-semibold">Expected schema</h2>
                  {referenced.length > 0 && <span className="text-muted-strong">references {[...new Set(referenced)].join(", ")}</span>}
                </div>
                <div className="min-h-0 flex-1">
                  <CodeView path={`inmemory://schemas/${result.sourceHash}/${target.schema}.json`} language="json" value={schemaJson} label={`JSON Schema for ${target.schema}`} />
                </div>
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function factoryExample(factory: ExampleFactory, e: IREndpoint, t: Target, mode: "full" | "minimal") {
  if (t.id === "request" && e.requestBody) return factory.example(e.requestBody, mode);
  if (t.id === "parameters") {
    return factory.example({ kind: "object", properties: e.parameters.map((p) => ({ name: p.name, required: p.required, schema: p.schema })) }, mode);
  }
  const status = Number(t.id.replace("response-", ""));
  const body = e.responses.find((r) => r.status === status)?.body;
  return body ? factory.example(body, mode) : {};
}

function ValidationResult({ outcome, edited, schema }: { outcome: ValidationOutcome | { parseError: string } | null; edited: boolean; schema: string }) {
  return (
    <div className="max-h-56 shrink-0 overflow-auto border-t border-line bg-surface px-3 py-2 text-xs" role="status" aria-live="polite" data-testid="validation-result">
      {!outcome ? (
        <p className="text-muted-strong">Press Validate to check this JSON against {schema}.</p>
      ) : "parseError" in outcome ? (
        <p className="flex items-center gap-1.5 text-error-ink">
          <CircleAlert size={14} aria-hidden /> {outcome.parseError}
        </p>
      ) : outcome.valid ? (
        <p className="flex items-center gap-1.5">
          <CircleCheck size={14} className="text-success-ink" aria-hidden />
          <span className="font-medium text-success-ink">Valid.</span> The JSON satisfies {schema}.
        </p>
      ) : (
        <>
          <p className="mb-1 flex items-center gap-1.5">
            <CircleAlert size={14} className="text-error-ink" aria-hidden />
            <span className="font-medium text-error-ink">Invalid.</span> {outcome.issues.length} problem{outcome.issues.length === 1 ? "" : "s"} found:
          </p>
          <ul className="flex flex-col gap-0.5 font-mono">
            {outcome.issues.map((i, n) => (
              <li key={n}>
                <span className="text-muted-strong">{i.instancePath || "/"}</span> {i.message} <span className="text-muted-strong">({i.keyword})</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {edited && <p className="mt-1 text-muted-strong">The input changed after this result. Validate again to refresh it.</p>}
    </div>
  );
}
