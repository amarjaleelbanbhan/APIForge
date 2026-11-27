"use client";

import { useMemo, useState } from "react";
import { TOKEN_TYPES, type Token, type TokenType } from "@/compiler";
import { EmptyState } from "@/components/ui/misc";

const LIMIT = 2000;

export function TokenInspector({ tokens, onReveal }: { tokens: Token[] | null; onReveal(t: Token): void }) {
  const [type, setType] = useState<"ALL" | TokenType>("ALL");
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    if (!tokens) return [];
    const q = query.trim().toLowerCase();
    return tokens.map((t, index) => ({ t, index })).filter(({ t }) => (type === "ALL" || t.type === type) && (!q || t.lexeme.toLowerCase().includes(q)));
  }, [tokens, type, query]);

  if (!tokens) return <EmptyState title="No tokens yet">Compile to see the token stream produced by the lexer.</EmptyState>;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line px-3 py-1.5 text-xs">
        <label className="flex items-center gap-1 text-muted-strong">
          Type
          <select value={type} onChange={(e) => setType(e.target.value as typeof type)} className="h-6 rounded-sm border border-line bg-surface px-1 text-xs text-fg" aria-label="Filter by token type">
            <option value="ALL">All types</option>
            {TOKEN_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter lexeme"
          aria-label="Filter by lexeme"
          className="h-6 w-32 rounded-sm border border-line bg-surface px-1.5 font-mono text-xs"
        />
        <span className="ml-auto text-muted-strong">
          {filtered.length} of {tokens.length} tokens
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full font-mono text-xs" aria-label="Token stream">
          <thead className="sticky top-0 bg-surface">
            <tr className="text-left text-2xs uppercase tracking-wider text-muted-strong">
              <th className="px-3 py-1 font-semibold">#</th>
              <th className="px-2 py-1 font-semibold">Type</th>
              <th className="px-2 py-1 font-semibold">Lexeme</th>
              <th className="px-2 py-1 font-semibold">Line</th>
              <th className="px-2 py-1 font-semibold">Col</th>
              <th className="px-2 py-1 font-semibold">Range</th>
            </tr>
          </thead>
          <tbody>
            {filtered.slice(0, LIMIT).map(({ t, index }) => (
              <tr key={index} className="cursor-pointer border-t border-line hover:bg-surface-2" onClick={() => onReveal(t)}>
                <td className="px-3 py-0.5 text-muted-strong">{index}</td>
                <td className="px-2 py-0.5">{t.type}</td>
                <td className="max-w-64 truncate px-2 py-0.5">{t.type === "EOF" ? <span className="text-muted-strong">‹eof›</span> : t.lexeme}</td>
                <td className="px-2 py-0.5">
                  <button type="button" className="underline-offset-2 hover:underline" aria-label={`Go to line ${t.line}, column ${t.column}`} onClick={(e) => { e.stopPropagation(); onReveal(t); }}>
                    {t.line}
                  </button>
                </td>
                <td className="px-2 py-0.5">{t.column}</td>
                <td className="px-2 py-0.5 text-muted-strong">
                  {t.start}–{t.end}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length > LIMIT && <p className="px-3 py-2 text-xs text-muted-strong">Showing the first {LIMIT} matching tokens.</p>}
      </div>
    </div>
  );
}
