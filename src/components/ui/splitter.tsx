"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";

interface SplitterProps {
  orientation: "vertical" | "horizontal";
  /** Current size of the panel being resized, in px. */
  value: number;
  min: number;
  max: number;
  onChange(value: number): void;
  label: string;
  /** +1 when dragging right/down grows the panel, -1 when it shrinks it. */
  direction?: 1 | -1;
  className?: string;
}

/**
 * Accessible window splitter (WAI-ARIA "separator" pattern): drag with a
 * pointer, or focus and use arrow keys (Shift for larger steps), Home and End.
 */
export function Splitter({ orientation, value, min, max, onChange, label, direction = 1, className = "" }: SplitterProps) {
  const start = useRef<{ pos: number; value: number } | null>(null);
  const clamp = (v: number) => Math.round(Math.min(max, Math.max(min, v)));

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { pos: orientation === "vertical" ? e.clientX : e.clientY, value };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!start.current) return;
    const pos = orientation === "vertical" ? e.clientX : e.clientY;
    onChange(clamp(start.current.value + (pos - start.current.pos) * direction));
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    start.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 64 : 16;
    const grow = orientation === "vertical" ? (direction === 1 ? "ArrowRight" : "ArrowLeft") : direction === 1 ? "ArrowDown" : "ArrowUp";
    const shrink = orientation === "vertical" ? (direction === 1 ? "ArrowLeft" : "ArrowRight") : direction === 1 ? "ArrowUp" : "ArrowDown";
    let next: number | null = null;
    if (e.key === grow) next = value + step;
    else if (e.key === shrink) next = value - step;
    else if (e.key === "Home") next = min;
    else if (e.key === "End") next = max;
    if (next !== null) {
      e.preventDefault();
      onChange(clamp(next));
    }
  };

  const isVertical = orientation === "vertical";
  return (
    <div
      role="separator"
      aria-orientation={orientation}
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
      className={`group relative z-10 shrink-0 touch-none select-none ${
        isVertical ? "w-px cursor-col-resize bg-line" : "h-px cursor-row-resize bg-line"
      } ${className}`}
    >
      <span
        aria-hidden
        className={`absolute bg-transparent transition-colors group-hover:bg-accent/60 group-focus-visible:bg-accent ${
          isVertical ? "inset-y-0 -left-[2px] w-[5px]" : "inset-x-0 -top-[2px] h-[5px]"
        }`}
      />
    </div>
  );
}
