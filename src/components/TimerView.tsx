import { motion } from "framer-motion";
import { Pause, Play, RotateCcw } from "lucide-react";
import { formatTime } from "../lib/color";
import type { TimerMode, TimerState } from "../types";

interface TimerViewProps {
  timer: TimerState;
  onStartPause: () => void;
  onReset: () => void;
  onSelectMode: (mode: TimerMode) => void;
  onSetDuration: (seconds: number, mode?: TimerMode, autoStart?: boolean) => void;
}

const QUICK_MINUTES = [1, 5, 10, 25];

const MODE_LABELS: { id: TimerMode; label: string }[] = [
  { id: "focus", label: "Focus" },
  { id: "shortBreak", label: "Short" },
  { id: "longBreak", label: "Long" },
];

export function TimerView({
  timer,
  onStartPause,
  onReset,
  onSelectMode,
  onSetDuration,
}: TimerViewProps) {
  const isBreak = timer.mode === "shortBreak" || timer.mode === "longBreak";
  const accent = timer.completedFlash
    ? "#34d399"
    : isBreak
    ? "#38bdf8"
    : "#fbbf24";
  const ratio =
    timer.totalSecs > 0
      ? Math.max(0, Math.min(1, timer.remainingSecs / timer.totalSecs))
      : 0;
  const circumference = 2 * Math.PI * 30;

  return (
    <div className="flex h-full items-center justify-between gap-4 px-4 pb-3 pt-1">
      {/* Progress Ring */}
      <div className="relative flex h-[78px] w-[78px] shrink-0 items-center justify-center">
        <svg className="h-full w-full -rotate-90" viewBox="0 0 72 72">
          <circle
            cx="36"
            cy="36"
            r="30"
            fill="none"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="5"
          />
          <motion.circle
            cx="36"
            cy="36"
            r="30"
            fill="none"
            stroke={accent}
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            animate={{ strokeDashoffset: circumference * (1 - ratio) }}
            transition={{ duration: 0.35, ease: "easeOut" }}
          />
        </svg>
        <div className="absolute flex flex-col items-center">
          <span className="text-[14px] font-semibold tabular-nums tracking-[-0.02em] text-white">
            {formatTime(timer.remainingSecs)}
          </span>
          <span className="text-[9px] uppercase tracking-wider text-white/45">
            {timer.completedFlash ? "Done" : timer.running ? "Live" : "Ready"}
          </span>
        </div>
      </div>

      {/* Controls & Presets */}
      <div className="flex flex-1 flex-col gap-2 min-w-0">
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center rounded-full bg-white/[0.06] p-0.5">
            {MODE_LABELS.map((m) => {
              const active = timer.mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMode(m.id)}
                  className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-medium transition ${
                    active
                      ? "bg-white/15 text-white"
                      : "text-white/50 hover:text-white/80"
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
          {timer.cycleCount > 0 && (
            <span className="text-[10px] font-medium text-amber-300/80 tabular-nums">
              #{timer.cycleCount}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {QUICK_MINUTES.map((min) => (
            <button
              key={min}
              type="button"
              onClick={() => onSetDuration(min * 60, "countdown", true)}
              className="flex-1 rounded-lg bg-white/[0.06] py-1 text-[11px] font-medium text-white/75 transition hover:bg-white/[0.14] hover:text-white tabular-nums"
            >
              {min}m
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={onStartPause}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-[12px] font-semibold text-black transition active:scale-[0.97]"
            style={{ backgroundColor: accent }}
          >
            {timer.running ? (
              <>
                <Pause className="h-3.5 w-3.5 fill-current" />
                Pause
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                Start
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onReset}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.08] text-white/70 transition hover:bg-white/[0.16] hover:text-white active:scale-90"
            aria-label="Reset timer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
