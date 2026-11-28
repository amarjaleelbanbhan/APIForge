/**
 * Resolves after the browser has painted the next frame.
 *
 * Use before synchronous, long-running work started from an input handler so the
 * interaction's visual feedback (e.g. a "Compiling" state) is presented first.
 * A bare `setTimeout(0)` is not enough: the timer usually fires before the
 * frame is rendered, so the paint — and the INP measurement — waits for the work.
 *
 * requestAnimationFrame runs just before the paint; the nested timeout runs in
 * the next task, after it. Hidden tabs do not run rAF, so they fall back to a timeout.
 */
export function yieldToPaint(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame !== "function" || (typeof document !== "undefined" && document.visibilityState === "hidden")) {
      setTimeout(resolve, 0);
      return;
    }
    requestAnimationFrame(() => setTimeout(resolve, 0));
  });
}
