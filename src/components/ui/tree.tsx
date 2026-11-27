"use client";

import { ChevronDown, ChevronRight } from "lucide-react";
import { useState, type ReactNode } from "react";

/**
 * Collapsible viewer for plain JSON-like data (AST, IR). Renders text nodes
 * only — values are never interpreted as HTML.
 */
export function DataTree({
  value,
  rootLabel,
  defaultDepth = 2,
  labelFor,
  onSelect,
}: {
  value: unknown;
  rootLabel: string;
  defaultDepth?: number;
  /** Optional summary shown next to an object key (e.g. node type and name). */
  labelFor?: (value: Record<string, unknown>) => ReactNode;
  /** Called when a node with a source location is activated. */
  onSelect?: (value: Record<string, unknown>) => void;
}) {
  return (
    <ul role="tree" aria-label={rootLabel} className="font-mono text-xs">
      <TreeNode name={rootLabel} value={value} depth={0} defaultDepth={defaultDepth} labelFor={labelFor} onSelect={onSelect} />
    </ul>
  );
}

function preview(value: unknown): ReactNode {
  if (value === null) return <span className="text-muted-strong">null</span>;
  if (typeof value === "string") return <span className="text-success-ink">{JSON.stringify(value)}</span>;
  if (typeof value === "number") return <span className="text-accent-ink">{String(value)}</span>;
  if (typeof value === "boolean") return <span className="text-accent-ink">{String(value)}</span>;
  return <span className="text-muted-strong">{String(value)}</span>;
}

function TreeNode({
  name,
  value,
  depth,
  defaultDepth,
  labelFor,
  onSelect,
}: {
  name: string;
  value: unknown;
  depth: number;
  defaultDepth: number;
  labelFor?: (value: Record<string, unknown>) => ReactNode;
  onSelect?: (value: Record<string, unknown>) => void;
}) {
  const isContainer = value !== null && typeof value === "object";
  const [open, setOpen] = useState(depth < defaultDepth);
  const indent = { paddingLeft: depth * 14 };

  if (!isContainer) {
    return (
      <li role="treeitem" aria-selected={false} className="flex gap-1.5 py-px" style={indent}>
        <span className="w-3.5 shrink-0" />
        <span className="text-muted-strong">{name}:</span>
        <span className="break-all">{preview(value)}</span>
      </li>
    );
  }

  const entries = Array.isArray(value) ? value.map((v, i) => [String(i), v] as const) : Object.entries(value as Record<string, unknown>);
  const summary = Array.isArray(value) ? `[${value.length}]` : labelFor?.(value as Record<string, unknown>) ?? `{${entries.length}}`;
  const hasLocation = !Array.isArray(value) && "location" in (value as object) && onSelect;

  return (
    <li role="treeitem" aria-expanded={open} aria-selected={false}>
      <div className="flex items-center gap-1.5 py-px" style={indent}>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-1.5 rounded-sm text-left hover:bg-surface-2"
          aria-label={`${open ? "Collapse" : "Expand"} ${name}`}
        >
          {open ? <ChevronDown size={14} strokeWidth={1.75} className="text-muted" /> : <ChevronRight size={14} strokeWidth={1.75} className="text-muted" />}
          <span className="text-fg">{name}</span>
        </button>
        <span className="text-muted-strong">{summary}</span>
        {hasLocation && (
          <button type="button" className="ml-1 text-2xs text-accent-ink underline-offset-2 hover:underline" onClick={() => onSelect!(value as Record<string, unknown>)}>
            go to source
          </button>
        )}
      </div>
      {open && (
        <ul role="group">
          {entries.map(([k, v]) => (
            <TreeNode key={k} name={k} value={v} depth={depth + 1} defaultDepth={defaultDepth} labelFor={labelFor} onSelect={onSelect} />
          ))}
        </ul>
      )}
    </li>
  );
}
