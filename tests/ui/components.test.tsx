// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { compile } from "@/compiler";
import { PipelineStatus } from "@/components/compiler/pipeline-status";
import { TokenInspector } from "@/components/compiler/token-inspector";
import { DiagnosticsPanel } from "@/components/diagnostics/diagnostics-panel";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Splitter } from "@/components/ui/splitter";
import { Tabs } from "@/components/ui/tabs";
import { SAMPLES } from "@/config/samples";
import { THEME_KEY } from "@/lib/theme";

const broken = compile(SAMPLES.find((s) => !s.valid)!.source);
const ok = compile(SAMPLES[0].source);

describe("DiagnosticsPanel", () => {
  it("shows counts and navigates to a diagnostic's location", () => {
    const onReveal = vi.fn();
    render(<DiagnosticsPanel diagnostics={broken.diagnostics} stale={false} onReveal={onReveal} />);
    expect(screen.getByTestId("error-count")).toHaveTextContent("11 errors");
    expect(screen.getByTestId("warning-count")).toHaveTextContent("2 warnings");
    const row = screen.getByRole("button", { name: /error SEM004: Invalid constraint: RANGE 80 TO 16, line 10, column 23/ });
    fireEvent.click(row);
    expect(onReveal).toHaveBeenCalledWith(expect.objectContaining({ code: "SEM004", location: expect.objectContaining({ start: expect.objectContaining({ line: 10, column: 23 }) }) }));
  });

  it("labels warnings as warnings, not errors", () => {
    render(<DiagnosticsPanel diagnostics={broken.diagnostics} stale={false} onReveal={() => {}} />);
    expect(screen.getByRole("button", { name: /^warning SEM103/ })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "warning" } });
    const list = screen.getByRole("list", { name: "Compiler diagnostics" });
    expect(within(list).getAllByRole("button")).toHaveLength(2);
  });

  it("has an empty state", () => {
    render(<DiagnosticsPanel diagnostics={[]} stale={false} onReveal={() => {}} />);
    expect(screen.getByText("No problems")).toBeInTheDocument();
  });
});

describe("PipelineStatus", () => {
  it("never marks stages after a failure as complete", () => {
    render(<PipelineStatus result={broken} />);
    expect(screen.getByTestId("stage-semantic")).toHaveAttribute("data-status", "failed");
    for (const id of ["ir", "generate", "validate"]) {
      const row = screen.getByTestId(`stage-${id}`);
      expect(row).toHaveAttribute("data-status", "skipped");
      expect(row).toHaveTextContent("Skipped");
      expect(row).not.toHaveTextContent(/ms/);
    }
  });

  it("shows measured times for successful stages", () => {
    render(<PipelineStatus result={ok} />);
    expect(screen.getByTestId("stage-validate")).toHaveTextContent(/Complete.*ms/);
  });
});

describe("TokenInspector", () => {
  it("filters by token type", () => {
    render(<TokenInspector tokens={ok.tokens} onReveal={() => {}} />);
    fireEvent.change(screen.getByLabelText("Filter by token type"), { target: { value: "STRING" } });
    const rows = within(screen.getByRole("table", { name: "Token stream" })).getAllByRole("row").slice(1);
    expect(rows.length).toBe(ok.tokens.filter((t) => t.type === "STRING").length);
    expect(rows.every((r) => r.textContent!.includes("STRING"))).toBe(true);
  });
});

describe("TokenInspector keyboard access", () => {
  it("each row has a focusable go-to-line button", () => {
    const onReveal = vi.fn();
    render(<TokenInspector tokens={ok.tokens} onReveal={onReveal} />);
    const second = ok.tokens[1];
    fireEvent.click(screen.getAllByRole("button", { name: `Go to line ${second.line}, column ${second.column}` })[0]);
    expect(onReveal).toHaveBeenCalledWith(second);
  });
});

describe("ThemeToggle", () => {
  it("switches and persists the theme", async () => {
    document.documentElement.dataset.theme = "light";
    render(<ThemeToggle />);
    const button = await screen.findByRole("button", { name: "Switch to dark theme" });
    expect(button).toHaveAttribute("title", "Switch to dark theme");
    await act(async () => fireEvent.click(button));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
    expect(await screen.findByRole("button", { name: "Switch to light theme" })).toBeInTheDocument();
  });
});

describe("Tabs", () => {
  it("supports arrow-key navigation", () => {
    const onChange = vi.fn();
    render(<Tabs label="Test" value="a" onChange={onChange} items={[{ id: "a", label: "A" }, { id: "b", label: "B" }]} />);
    const tab = screen.getByRole("tab", { name: "A" });
    expect(tab).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(tab, { key: "ArrowRight" });
    expect(onChange).toHaveBeenCalledWith("b");
  });
});

describe("Splitter", () => {
  it("is keyboard resizable within bounds", () => {
    const onChange = vi.fn();
    render(<Splitter orientation="horizontal" value={200} min={100} max={300} direction={-1} onChange={onChange} label="Resize" />);
    const sep = screen.getByRole("separator", { name: "Resize" });
    fireEvent.keyDown(sep, { key: "ArrowUp" });
    expect(onChange).toHaveBeenLastCalledWith(216);
    fireEvent.keyDown(sep, { key: "End" });
    expect(onChange).toHaveBeenLastCalledWith(300);
  });
});

describe("ThemeToggle with a visible label", () => {
  it("starts its accessible name with the visible text (WCAG 2.5.3)", async () => {
    document.documentElement.dataset.theme = "light";
    render(<ThemeToggle showLabel />);
    const button = await screen.findByRole("button", { name: "Light theme. Switch to dark theme" });
    expect(button).toHaveTextContent("Light theme");
  });
});
