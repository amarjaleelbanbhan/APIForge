"use client";

import {
  BookOpen,
  Boxes,
  CodeXml,
  Copy,
  Download,
  FileCode,
  FlaskConical,
  FolderPlus,
  Pencil,
  Plus,
  Trash2,
  Upload,
  Database,
  FileJson,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId, useRef, useState, type FormEvent } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Status } from "@/components/ui/misc";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { SAMPLES } from "@/config/samples";
import { downloadText } from "@/lib/downloads/download";
import { ThemeToggle } from "./theme-toggle";

const NAV = [
  { href: "/workspace", label: "Workspace", icon: CodeXml },
  { href: "/artifacts", label: "Artifacts", icon: Boxes },
  { href: "/playground", label: "Playground", icon: FlaskConical },
  { href: "/documentation", label: "Documentation", icon: BookOpen },
] as const;

type DialogState =
  | { kind: "none" }
  | { kind: "new-project" }
  | { kind: "rename-project" }
  | { kind: "delete-project" }
  | { kind: "new-file" }
  | { kind: "rename-file"; fileId: string; current: string }
  | { kind: "delete-file"; fileId: string; name: string }
  | { kind: "add-sample" };

export function Brand() {
  return (
    <Link href="/workspace" className="flex items-center gap-2 rounded-sm">
      <span aria-hidden className="flex h-6 w-6 items-center justify-center rounded-sm bg-fg font-mono text-xs font-semibold text-app">
        AF
      </span>
      <span className="text-sm font-semibold tracking-tight text-fg">APIForge</span>
      <span className="hidden text-2xs uppercase tracking-wider text-muted-strong xl:inline">contract compiler</span>
    </Link>
  );
}

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const ws = useWorkspace();
  const { data, activeProject, activeFile, hydrated } = ws;
  const [dialog, setDialog] = useState<DialogState>({ kind: "none" });
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const uid = useId();
  const ids = { project: `${uid}-project`, select: `${uid}-select`, files: `${uid}-files`, generated: `${uid}-generated`, name: `${uid}-name`, nameError: `${uid}-name-error` };

  const open = (d: DialogState, initialName = "") => {
    setDialog(d);
    setName(initialName);
    setError(null);
  };
  const close = () => setDialog({ kind: "none" });

  const submitName = (e: FormEvent) => {
    e.preventDefault();
    let r: { ok: true } | { ok: false; error: string } = { ok: true };
    if (dialog.kind === "new-project") r = ws.createProject(name);
    else if (dialog.kind === "rename-project" && activeProject) r = ws.renameProject(activeProject.id, name);
    else if (dialog.kind === "new-file") r = ws.createFile(name);
    else if (dialog.kind === "rename-file") r = ws.renameFile(dialog.fileId, name);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    close();
  };

  const onImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const r = ws.importProjectText(text);
      if (r.ok) ws.notify("success", `Imported project from ${file.name}.`);
      else ws.notify("error", `Import failed: ${r.error}`);
    } catch (e) {
      ws.notify("error", `Could not read ${file.name}: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  };

  const onExport = () => {
    const exp = ws.exportActiveProject();
    if (!exp) return;
    const r = downloadText(exp.fileName, exp.content, "application/json");
    if (r.ok) ws.notify("success", `Exported ${exp.fileName} (saved files only).`);
    else ws.notify("error", r.error);
  };

  const nameDialog = dialog.kind === "new-project" || dialog.kind === "rename-project" || dialog.kind === "new-file" || dialog.kind === "rename-file";
  const dialogTitle =
    dialog.kind === "new-project" ? "New project" : dialog.kind === "rename-project" ? "Rename project" : dialog.kind === "new-file" ? "New contract file" : "Rename file";

  const compilation = activeFile ? ws.compilations[activeFile.id] : undefined;

  return (
    <nav aria-label="Workspace" className="flex h-full flex-col bg-surface">
      <div className="flex h-11 shrink-0 items-center border-b border-line px-3">
        <Brand />
      </div>

      <ul className="border-b border-line p-1.5">
        {NAV.map(({ href, label, icon: Icon }) => {
          const current = pathname === href;
          return (
            <li key={href}>
              <Link
                href={href}
                onClick={onNavigate}
                aria-current={current ? "page" : undefined}
                className={`flex h-8 items-center gap-2 rounded-sm px-2 text-sm ${current ? "bg-surface-2 font-medium text-fg" : "text-muted-strong hover:bg-surface-2 hover:text-fg"}`}
              >
                <Icon size={16} strokeWidth={1.75} aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {/* Project */}
        <section aria-labelledby={ids.project} className="border-b border-line px-3 py-2.5">
          <div className="mb-1.5 flex items-center justify-between">
            <h2 id={ids.project} className="text-2xs font-semibold uppercase tracking-wider text-muted-strong">
              Project
            </h2>
            <div className="flex items-center">
              <IconButton label="New project" onClick={() => open({ kind: "new-project" })} disabled={!hydrated}>
                <FolderPlus size={15} strokeWidth={1.75} />
              </IconButton>
              <IconButton label="Import project" onClick={() => importRef.current?.click()} disabled={!hydrated}>
                <Upload size={15} strokeWidth={1.75} />
              </IconButton>
              <IconButton label="Export project" onClick={onExport} disabled={!activeProject}>
                <Download size={15} strokeWidth={1.75} />
              </IconButton>
            </div>
          </div>
          <input
            ref={importRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            aria-label="Import project file"
            data-testid="import-input"
            onChange={(e) => onImport(e.target.files?.[0])}
          />
          {data.projects.length > 0 ? (
            <div className="flex items-center gap-1">
              <label htmlFor={ids.select} className="sr-only">
                Active project
              </label>
              <select
                id={ids.select}
                value={activeProject?.id ?? ""}
                onChange={(e) => ws.selectProject(e.target.value)}
                className="h-7 min-w-0 flex-1 rounded-sm border border-line bg-surface px-1.5 text-sm text-fg"
              >
                {data.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <IconButton label="Rename project" onClick={() => open({ kind: "rename-project" }, activeProject?.name ?? "")} disabled={!activeProject}>
                <Pencil size={14} strokeWidth={1.75} />
              </IconButton>
              <IconButton label="Delete project" onClick={() => open({ kind: "delete-project" })} disabled={!activeProject}>
                <Trash2 size={14} strokeWidth={1.75} />
              </IconButton>
            </div>
          ) : (
            hydrated && <p className="text-xs text-muted-strong">No projects yet.</p>
          )}
        </section>

        {/* Files */}
        <section aria-labelledby={ids.files} className="border-b border-line px-1.5 py-2.5">
          <div className="mb-1 flex items-center justify-between px-1.5">
            <h2 id={ids.files} className="text-2xs font-semibold uppercase tracking-wider text-muted-strong">
              Contracts
            </h2>
            <div className="flex items-center">
              <IconButton label="Add sample contract" onClick={() => open({ kind: "add-sample" })} disabled={!hydrated}>
                <FileJson size={15} strokeWidth={1.75} />
              </IconButton>
              <IconButton label="New contract file" onClick={() => open({ kind: "new-file" })} disabled={!hydrated}>
                <Plus size={15} strokeWidth={1.75} />
              </IconButton>
            </div>
          </div>
          {activeProject && activeProject.files.length > 0 ? (
            <ul aria-label="Contract files">
              {activeProject.files.map((f) => {
                const active = f.id === activeFile?.id;
                const dirty = ws.isDirty(f.id);
                return (
                  <li key={f.id} className={`group flex items-center rounded-sm ${active ? "bg-surface-2" : "hover:bg-surface-2"}`}>
                    <button
                      type="button"
                      onClick={() => {
                        ws.selectFile(f.id);
                        onNavigate?.();
                      }}
                      aria-current={active ? "true" : undefined}
                      className={`flex h-7 min-w-0 flex-1 items-center gap-1.5 px-1.5 text-left text-sm ${active ? "font-medium text-fg" : "text-muted-strong"}`}
                    >
                      <FileCode size={14} strokeWidth={1.75} className="shrink-0" aria-hidden />
                      <span className="truncate">{f.name}</span>
                      {dirty && (
                        <span className="ml-auto flex items-center gap-1 text-2xs text-muted-strong">
                          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-accent" />
                          <span className="sr-only">unsaved changes</span>
                        </span>
                      )}
                    </button>
                    <div className={`flex items-center pr-0.5 ${active ? "" : "opacity-0 group-focus-within:opacity-100 group-hover:opacity-100"}`}>
                      <IconButton label={`Rename ${f.name}`} onClick={() => open({ kind: "rename-file", fileId: f.id, current: f.name }, f.name)}>
                        <Pencil size={13} strokeWidth={1.75} />
                      </IconButton>
                      <IconButton label={`Duplicate ${f.name}`} onClick={() => {
                        const r = ws.duplicateFile(f.id);
                        if (!r.ok) ws.notify("error", r.error);
                      }}>
                        <Copy size={13} strokeWidth={1.75} />
                      </IconButton>
                      <IconButton label={`Delete ${f.name}`} onClick={() => open({ kind: "delete-file", fileId: f.id, name: f.name })}>
                        <Trash2 size={13} strokeWidth={1.75} />
                      </IconButton>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            hydrated && <p className="px-1.5 text-xs text-muted-strong">No contract files. Create one or add a sample.</p>
          )}
        </section>

        {/* Generated artifacts */}
        <section aria-labelledby={ids.generated} className="px-3 py-2.5">
          <h2 id={ids.generated} className="mb-1.5 text-2xs font-semibold uppercase tracking-wider text-muted-strong">
            Generated artifacts
          </h2>
          {compilation?.artifacts ? (
            <>
              {ws.activeStale && <Status kind="stale" className="mb-1">Outdated — source changed</Status>}
              <ul>
                {compilation.artifacts.files.map((a) => (
                  <li key={a.id}>
                    <Link
                      href={`/artifacts?artifact=${a.id}`}
                      onClick={onNavigate}
                      className="flex h-6 items-center gap-1.5 rounded-sm px-1 font-mono text-xs text-muted-strong hover:bg-surface-2 hover:text-fg"
                    >
                      <span className="truncate">{a.fileName}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-xs text-muted-strong">{compilation ? "Last compilation failed; no artifacts." : "Compile the active contract to generate artifacts."}</p>
          )}
        </section>
      </div>

      <div className="flex h-10 shrink-0 items-center justify-between border-t border-line px-2">
        <ThemeToggle showLabel />
        <StorageIndicator />
      </div>

      <Dialog open={nameDialog} onClose={close} title={dialogTitle}>
        <form onSubmit={submitName} className="flex flex-col gap-2" noValidate>
          <label htmlFor={ids.name} className="text-xs font-medium text-muted-strong">
            Name
          </label>
          <input
            id={ids.name}
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={!!error}
            aria-describedby={error ? ids.nameError : undefined}
            placeholder={dialog.kind.includes("file") ? "orders.apif" : "My API"}
            className="h-8 rounded-sm border border-line bg-surface px-2 text-sm"
          />
          {error && (
            <p id={ids.nameError} role="alert" className="text-xs text-error-ink">
              {error}
            </p>
          )}
          <div className="mt-2 flex justify-end gap-2">
            <Button onClick={close}>Cancel</Button>
            <Button type="submit" variant="primary">
              {dialog.kind.startsWith("rename") ? "Rename" : "Create"}
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={dialog.kind === "delete-file"}
        onClose={close}
        title="Delete contract file?"
        description={dialog.kind === "delete-file" ? `"${dialog.name}" will be removed from this browser. This cannot be undone.` : undefined}
        footer={
          <>
            <Button onClick={close}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                if (dialog.kind === "delete-file") {
                  const r = ws.deleteFile(dialog.fileId);
                  if (!r.ok) ws.notify("error", `Delete failed: ${r.error}`);
                }
                close();
              }}
            >
              Delete file
            </Button>
          </>
        }
      />

      <Dialog
        open={dialog.kind === "delete-project"}
        onClose={close}
        title="Delete project?"
        description={activeProject ? `"${activeProject.name}" and its ${activeProject.files.length} file(s) will be removed from this browser. Export it first if you want a copy.` : undefined}
        footer={
          <>
            <Button onClick={close}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                if (activeProject) {
                  const r = ws.deleteProject(activeProject.id);
                  if (!r.ok) ws.notify("error", `Delete failed: ${r.error}`);
                }
                close();
              }}
            >
              Delete project
            </Button>
          </>
        }
      />

      <Dialog open={dialog.kind === "add-sample"} onClose={close} title="Add a sample contract" description="The sample is copied into the active project.">
        <ul className="flex flex-col gap-1">
          {SAMPLES.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => {
                  const r = ws.addSample(s.id);
                  if (!r.ok) ws.notify("error", r.error);
                  close();
                  onNavigate?.();
                }}
                className="flex w-full flex-col items-start rounded-sm border border-line px-3 py-2 text-left hover:bg-surface-2"
              >
                <span className="text-sm font-medium">{s.name}</span>
                <span className="text-xs text-muted-strong">{s.description}</span>
              </button>
            </li>
          ))}
        </ul>
      </Dialog>
    </nav>
  );
}

function StorageIndicator() {
  const { storage, hydrated } = useWorkspace();
  if (!hydrated) return null;
  if (storage.state === "ready") {
    return (
      <span className="flex items-center gap-1 text-2xs text-muted-strong" title="Projects are stored in this browser only">
        <Database size={12} strokeWidth={1.75} aria-hidden />
        Local storage
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1 text-2xs text-error-ink" title={storage.message} role="alert">
      <Database size={12} strokeWidth={1.75} aria-hidden />
      {storage.state === "unavailable" ? "Storage unavailable" : "Storage error"}
    </span>
  );
}
