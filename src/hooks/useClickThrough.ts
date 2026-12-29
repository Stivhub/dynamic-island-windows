import { useCallback, useEffect, useRef } from "react";
import { isTauri, tauriApi } from "../lib/tauri";

/**
 * Reports the pill's current bounding rectangle (in CSS logical pixels relative to the
 * transparent overlay window) to the Rust click-through hit-tester.
 */
export function useClickThrough(
  elementRef: React.RefObject<HTMLElement | null>,
  radius: number,
  isExpanded: boolean,
  depsKey: string
) {
  const rafRef = useRef<number | null>(null);
  const lastSentRef = useRef<string>("");

  const pushRect = useCallback(() => {
    if (!isTauri() || !elementRef.current) return;
    const r = elementRef.current.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return;

    const payload = {
      x: Math.round(r.left * 10) / 10,
      y: Math.round(r.top * 10) / 10,
      width: Math.round(r.width * 10) / 10,
      height: Math.round(r.height * 10) / 10,
      radius,
    };
    const sig = `${payload.x}|${payload.y}|${payload.width}|${payload.height}|${payload.radius}`;
    if (sig !== lastSentRef.current) {
      lastSentRef.current = sig;
      void tauriApi.updateHitRect(payload);
    }
  }, [elementRef, radius]);

  useEffect(() => {
    if (!isTauri()) return;
    void tauriApi.setExpandedState(isExpanded);
  }, [isExpanded]);

  useEffect(() => {
    if (!isTauri()) return;
    pushRect();

    // Sample briefly during spring morphs so click-through hugs the animated silhouette.
    const started = performance.now();
    const tick = () => {
      pushRect();
      if (performance.now() - started < 520) {
        rafRef.current = window.requestAnimationFrame(tick);
      }
    };
    rafRef.current = window.requestAnimationFrame(tick);

    const el = elementRef.current;
    const observer =
      typeof ResizeObserver !== "undefined" && el
        ? new ResizeObserver(() => pushRect())
        : null;
    if (observer && el) observer.observe(el);

    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      observer?.disconnect();
    };
  }, [depsKey, pushRect, elementRef]);

  return pushRect;
}
