"use client";

import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";

export interface TabItem<T extends string> {
  id: T;
  label: ReactNode;
  /** Short badge such as a count. */
  badge?: ReactNode;
}

interface TabsProps<T extends string> {
  items: readonly TabItem<T>[];
  value: T;
  onChange(id: T): void;
  label: string;
  className?: string;
  /** Extra controls rendered at the end of the tab strip. */
  actions?: ReactNode;
  /** id of the element showing the selected tab's content (one shared panel). */
  panelId?: string;
}

/** WAI-ARIA tablist with roving focus (arrow keys, Home, End). Panels use tabPanelProps(). */
export function Tabs<T extends string>({ items, value, onChange, label, className = "", actions, panelId }: TabsProps<T>) {
  const base = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (e: KeyboardEvent, index: number) => {
    let next = -1;
    if (e.key === "ArrowRight") next = (index + 1) % items.length;
    else if (e.key === "ArrowLeft") next = (index - 1 + items.length) % items.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = items.length - 1;
    if (next >= 0) {
      e.preventDefault();
      onChange(items[next].id);
      refs.current[next]?.focus();
    }
  };

  return (
    <div className={`flex min-w-0 items-stretch border-b border-line ${className}`}>
      <div role="tablist" aria-label={label} className="flex min-w-0 flex-1 items-stretch overflow-x-auto">
        {items.map((item, i) => {
          const selected = item.id === value;
          return (
            <button
              key={item.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              id={`${base}-tab-${item.id}`}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls={selected ? panelId : undefined}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(item.id)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={`relative flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3 py-2 text-xs font-medium transition-colors ${
                selected ? "text-fg" : "text-muted-strong hover:text-fg"
              }`}
            >
              {item.label}
              {item.badge !== undefined && item.badge !== null && item.badge !== false && (
                <span className="rounded-sm bg-surface-2 px-1 font-mono text-2xs text-muted-strong">{item.badge}</span>
              )}
              {selected && <span aria-hidden className="absolute inset-x-2 bottom-[-1px] h-[2px] bg-accent" />}
            </button>
          );
        })}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-1 px-1.5">{actions}</div>}
    </div>
  );
}
