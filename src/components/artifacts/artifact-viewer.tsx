"use client";

import { Check, Copy, Download, Eye, FileCode } from "lucide-react";
import { useId, useState } from "react";
import type { Artifact, ArtifactId, CompilationResult, OpenApiDocument } from "@/compiler";
import { CodeView } from "@/components/editor/lazy";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { Button, IconButton } from "@/components/ui/button";
import { EmptyState, MethodBadge, Status } from "@/components/ui/misc";
import { Tabs } from "@/components/ui/tabs";
import { copyText, downloadText } from "@/lib/downloads/download";
import { ScenarioRunner } from "./scenario-runner";

export type ArtifactTab = "openapi" | "json-schema" | "typescript" | "validators" | "tests";

export const ARTIFACT_TABS: { id: ArtifactTab; label: string }[] = [
  { id: "openapi", label: "OpenAPI" },
  { id: "json-schema", label: "JSON Schema" },
  { id: "typescript", label: "TypeScript" },
  { id: "validators", label: "Validators" },
  { id: "tests", label: "Tests" },
];

export function tabForArtifact(id: ArtifactId | null): ArtifactTab | null {
  switch (id) {
    case "openapi-yaml":
    case "openapi-json":
      return "openapi";
    case "json-schema":
      return "json-schema";
    case "typescript":
      return "typescript";
    case "validators":
      return "validators";
    case "scenarios":
      return "tests";
    default:
      return null;
  }
}

interface ArtifactViewerProps {
  result: CompilationResult | null;
  stale: boolean;
  tab: ArtifactTab;
  onTabChange(tab: ArtifactTab): void;
  onCompile?(): void;
  /** Initial OpenAPI format. */
  initialFormat?: "yaml" | "json";
}

export function ArtifactViewer({ result, stale, tab, onTabChange, onCompile, initialFormat = "yaml" }: ArtifactViewerProps) {
  const { notify } = useWorkspace();
  const [format, setFormat] = useState<"yaml" | "json">(initialFormat);
  const [compactJson, setCompactJson] = useState(false);
  const [openapiView, setOpenapiView] = useState<"source" | "preview">("source");
  const [testView, setTestView] = useState<"runner" | "source">("runner");
  const [copied, setCopied] = useState(false);
  const panelId = useId();

  const artifacts = result?.artifacts;
  const fileFor = (t: ArtifactTab): Artifact | undefined => {
    if (!artifacts) return undefined;
    const id: ArtifactId = t === "openapi" ? (format === "yaml" ? "openapi-yaml" : "openapi-json") : t === "tests" ? "scenarios" : t;
    return artifacts.files.find((f) => f.id === id);
  };
  const file = fileFor(tab);
  const isJson = file?.language === "json";
  const displayed = file ? (isJson && compactJson ? JSON.stringify(JSON.parse(file.content)) : file.content) : "";

  const onCopy = async () => {
    if (!file) return;
    const ok = await copyText(displayed);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } else notify("error", "Clipboard access was denied by the browser.");
  };
  const onDownload = () => {
    if (!file) return;
    const r = downloadText(file.fileName, displayed, file.mimeType);
    if (r.ok) notify("success", `Downloaded ${file.fileName}${stale ? " (from the last compilation; source has changed since)" : ""}.`);
    else notify("error", r.error);
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface">
      <Tabs label="Generated artifacts" items={ARTIFACT_TABS} value={tab} onChange={onTabChange} panelId={panelId} />

      <div id={panelId} role="tabpanel" aria-label={ARTIFACT_TABS.find((t) => t.id === tab)!.label} className="flex min-h-0 flex-1 flex-col">
      {!result ? (
        <EmptyState icon={<FileCode size={20} />} title="No artifacts yet" action={onCompile && <Button variant="primary" size="sm" onClick={onCompile}>Compile</Button>}>
          Compile the active contract to generate OpenAPI, JSON Schema, TypeScript, validators and test scenarios.
        </EmptyState>
      ) : !artifacts ? (
        <EmptyState title="No artifacts: compilation failed">
          Generation runs only when lexing, parsing and semantic analysis report no errors. See Problems for details.
        </EmptyState>
      ) : (
        <>
          <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-3 py-1.5 text-xs">
            {file && <span className="font-mono text-muted-strong">{file.fileName}</span>}
            {stale && (
              <span data-testid="stale-indicator">
                <Status kind="stale">Outdated: source changed since this compilation</Status>
              </span>
            )}
            {file && <ValidationBadge artifact={file} />}
            <div className="ml-auto flex items-center gap-1">
              {tab === "openapi" && (
                <>
                  <SegmentedToggle
                    label="OpenAPI format"
                    value={format}
                    options={[
                      { id: "yaml", label: "YAML" },
                      { id: "json", label: "JSON" },
                    ]}
                    onChange={(v) => setFormat(v as "yaml" | "json")}
                  />
                  <IconButton label={openapiView === "preview" ? "Show source" : "Show preview"} pressed={openapiView === "preview"} onClick={() => setOpenapiView((v) => (v === "preview" ? "source" : "preview"))}>
                    <Eye size={15} strokeWidth={1.75} />
                  </IconButton>
                </>
              )}
              {tab === "tests" && (
                <SegmentedToggle
                  label="Tests view"
                  value={testView}
                  options={[
                    { id: "runner", label: "Runner" },
                    { id: "source", label: "JSON" },
                  ]}
                  onChange={(v) => setTestView(v as "runner" | "source")}
                />
              )}
              {isJson && (tab !== "tests" || testView === "source") && (
                <Button size="sm" variant="ghost" onClick={() => setCompactJson((c) => !c)} aria-pressed={compactJson} title="Toggle between formatted and minified JSON">
                  {compactJson ? "Format JSON" : "Minify JSON"}
                </Button>
              )}
              <IconButton label={copied ? "Copied" : "Copy to clipboard"} onClick={onCopy} disabled={!file}>
                {copied ? <Check size={15} strokeWidth={1.75} className="text-success-ink" /> : <Copy size={15} strokeWidth={1.75} />}
              </IconButton>
              <IconButton label={file ? `Download ${file.fileName}` : "Download"} onClick={onDownload} disabled={!file} data-testid="download-artifact">
                <Download size={15} strokeWidth={1.75} />
              </IconButton>
            </div>
          </div>
          <div className="min-h-0 flex-1" data-testid={`artifact-${tab}`}>
            {tab === "openapi" && openapiView === "preview" ? (
              <OpenApiPreview document={artifacts.openapi} />
            ) : tab === "tests" && testView === "runner" ? (
              <ScenarioRunner result={result} />
            ) : file ? (
              <CodeView path={`inmemory://artifacts/${result.sourceHash}/${file.fileName}${compactJson ? ".min" : ""}`} language={file.language} value={displayed} label={`${file.label} artifact, read only`} />
            ) : null}
          </div>
        </>
      )}
      </div>
    </div>
  );
}

function ValidationBadge({ artifact }: { artifact: Artifact }) {
  const c = artifact.check;
  if (c.status === "not-run") {
    return (
      <span className="text-muted-strong" title={c.validator}>
        Not validated in browser
      </span>
    );
  }
  return (
    <span title={c.status === "failed" ? c.errors.join("\n") : c.validator}>
      <Status kind={c.status === "passed" ? "passed" : "failed"}>{c.status === "passed" ? `Valid (${c.validator})` : "Validation failed"}</Status>
    </span>
  );
}

function SegmentedToggle({ label, value, options, onChange }: { label: string; value: string; options: { id: string; label: string }[]; onChange(v: string): void }) {
  return (
    <div role="group" aria-label={label} className="flex overflow-hidden rounded-sm border border-line">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`h-6 px-2 text-2xs font-medium ${value === o.id ? "bg-surface-2 text-fg" : "text-muted-strong hover:text-fg"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Human-readable summary of the generated OpenAPI document (rendered from the document itself). */
function OpenApiPreview({ document }: { document: OpenApiDocument }) {
  const ops = Object.entries(document.paths).flatMap(([path, item]) => Object.entries(item).map(([method, op]) => ({ path, method, op: op as Record<string, unknown> })));
  return (
    <div className="h-full overflow-auto p-3 text-xs" tabIndex={0} aria-label="OpenAPI preview">
      <p className="mb-3">
        <span className="text-base font-semibold">{document.info.title}</span> <span className="font-mono text-muted-strong">v{document.info.version} · OpenAPI {document.openapi}</span>
      </p>
      {document.info.description && <p className="mb-3 text-muted-strong">{document.info.description}</p>}
      <ul className="flex flex-col gap-2">
        {ops.map(({ path, method, op }) => {
          const params = (op.parameters as { name: string; in: string; required: boolean; schema: { type: string } }[] | undefined) ?? [];
          const responses = Object.entries(op.responses as Record<string, { description: string; content?: unknown }>);
          const body = op.requestBody as { content: Record<string, { schema: { $ref: string } }> } | undefined;
          return (
            <li key={method + path} className="rounded-sm border border-line">
              <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface-2 px-2 py-1">
                <MethodBadge method={method} />
                <span className="font-mono">{path}</span>
                <span className="ml-auto font-mono text-muted-strong">{String(op.operationId)}</span>
              </div>
              <div className="grid gap-1 px-2 py-1.5">
                {typeof op.summary === "string" && <p>{op.summary}</p>}
                {params.length > 0 && (
                  <p className="font-mono">
                    <span className="text-muted-strong">params </span>
                    {params.map((p) => `${p.name} (${p.in}, ${p.schema.type}${p.required ? ", required" : ""})`).join(" · ")}
                  </p>
                )}
                {body && (
                  <p className="font-mono">
                    <span className="text-muted-strong">body </span>
                    {body.content["application/json"].schema.$ref.split("/").pop()}
                  </p>
                )}
                <p className="font-mono">
                  <span className="text-muted-strong">responses </span>
                  {responses.map(([code, r]) => `${code} ${r.description}`).join(" · ")}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
