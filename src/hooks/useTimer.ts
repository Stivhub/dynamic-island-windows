import { useCallback, useEffect, useRef, useState } from "react";
import type { TimerMode, TimerState } from "../types";

export const TIMER_PRESETS: Record<TimerMode, number> = {
  countdown: 5 * 60,
  focus: 25 * 60,
  shortBreak: 5 * 60,
  longBreak: 15 * 60,
};

export function useTimer(onComplete?: (mode: TimerMode) => void) {
  const [state, setState] = useState<TimerState>({
    mode: "focus",
    totalSecs: TIMER_PRESETS.focus,
    remainingSecs: TIMER_PRESETS.focus,
    running: false,
    completedFlash: false,
    cycleCount: 0,
  });

  const endAtRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const isActive = state.running || state.remainingSecs < state.totalSecs || state.completedFlash;

  useEffect(() => {
    if (!state.running) {
      endAtRef.current = null;
      return;
    }

    if (endAtRef.current === null) {
      endAtRef.current = Date.now() + state.remainingSecs * 1000;
    }

    const id = window.setInterval(() => {
      if (endAtRef.current === null) return;
      const left = Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000));
      if (left <= 0) {
        endAtRef.current = null;
        setState((prev) => {
          onCompleteRef.current?.(prev.mode);
          return {
            ...prev,
            running: false,
            remainingSecs: 0,
            completedFlash: true,
            cycleCount: prev.mode === "focus" ? prev.cycleCount + 1 : prev.cycleCount,
          };
        });
        if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
        flashTimerRef.current = window.setTimeout(() => {
          setState((prev) => ({
            ...prev,
            completedFlash: false,
            remainingSecs: prev.totalSecs,
          }));
        }, 3800);
      } else {
        setState((prev) =>
          prev.remainingSecs === left ? prev : { ...prev, remainingSecs: left }
        );
      }
    }, 250);

    return () => window.clearInterval(id);
  }, [state.running]);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  const startPause = useCallback(() => {
    setState((prev) => {
      if (prev.running) {
        endAtRef.current = null;
        return { ...prev, running: false };
      }
      const nextRemaining = prev.remainingSecs <= 0 ? prev.totalSecs : prev.remainingSecs;
      endAtRef.current = Date.now() + nextRemaining * 1000;
      return {
        ...prev,
        remainingSecs: nextRemaining,
        running: true,
        completedFlash: false,
      };
    });
  }, []);

  const reset = useCallback(() => {
    endAtRef.current = null;
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    setState((prev) => ({
      ...prev,
      remainingSecs: prev.totalSecs,
      running: false,
      completedFlash: false,
    }));
  }, []);

  const setDuration = useCallback((seconds: number, mode: TimerMode = "countdown", autoStart = false) => {
    const safe = Math.max(10, Math.min(3 * 3600, Math.round(seconds)));
    endAtRef.current = autoStart ? Date.now() + safe * 1000 : null;
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    setState((prev) => ({
      ...prev,
      mode,
      totalSecs: safe,
      remainingSecs: safe,
      running: autoStart,
      completedFlash: false,
    }));
  }, []);

  const selectMode = useCallback((mode: TimerMode) => {
    const secs = TIMER_PRESETS[mode];
    endAtRef.current = null;
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    setState((prev) => ({
      ...prev,
      mode,
      totalSecs: secs,
      remainingSecs: secs,
      running: false,
      completedFlash: false,
    }));
  }, []);

  return {
    timer: state,
    isActive,
    startPause,
    reset,
    setDuration,
    selectMode,
  };
}
